import { NextResponse } from "next/server";
import { isAllowedStudentEmail } from "@/lib/auth";
import { checkStudentEligibility } from "@/lib/eligibility";
import { createClient } from "@/lib/supabase/server";
import type {
  Company,
  CompanyResponse,
  ResponseStatus,
  StudentProfile,
  StudentSpecialDocument,
} from "@/lib/types";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedStudentEmail(user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const companyId = String(body.company_id ?? "");
  const status: ResponseStatus =
    body.status === "interested" ? "interested" : "not_interested";

  if (!companyId) {
    return NextResponse.json(
      { error: "company_id is required." },
      { status: 400 }
    );
  }

  const [{ data: student }, { data: company }, { data: existingResp }] =
    await Promise.all([
      supabase.from("students").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("companies").select("*").eq("id", companyId).maybeSingle(),
      supabase
        .from("company_responses")
        .select("*")
        .eq("company_id", companyId)
        .eq("student_id", user.id)
        .maybeSingle(),
    ]);

  if (!company) {
    return NextResponse.json({ error: "Company not found." }, { status: 404 });
  }

  const typedCompany = company as Company;
  const typedStudent = student as StudentProfile | null;
  const typedExistingResp = existingResp as CompanyResponse | null;

  if (new Date(typedCompany.deadline).getTime() <= Date.now()) {
    return NextResponse.json(
      { error: "The deadline for this placement drive has passed." },
      { status: 400 }
    );
  }

  if (!typedStudent || !typedStudent.profile_completed) {
    return NextResponse.json(
      {
        error:
          "Please complete your academic profile and upload your CV before responding.",
      },
      { status: 400 }
    );
  }

  const incomingDocs: StudentSpecialDocument[] = Array.isArray(
    body.special_documents
  )
    ? (body.special_documents as Array<Record<string, unknown>>)
        .map((d) => ({
          attachment_id: String(d.attachment_id ?? "").trim(),
          label: String(d.label ?? "Special Document").trim(),
          file_url: String(d.file_url ?? "").trim(),
          file_name: String(d.file_name ?? "").trim(),
          uploaded_at: String(d.uploaded_at ?? new Date().toISOString()),
        }))
        .filter((d) => d.attachment_id && d.file_url)
    : [];

  const mergedDocsMap = new Map<string, StudentSpecialDocument>();
  if (Array.isArray(typedExistingResp?.special_documents)) {
    for (const d of typedExistingResp.special_documents) {
      if (d.attachment_id && d.file_url) {
        mergedDocsMap.set(d.attachment_id, d);
      }
    }
  }
  for (const d of incomingDocs) {
    mergedDocsMap.set(d.attachment_id, d);
  }
  const finalSpecialDocs = Array.from(mergedDocsMap.values());

  if (status === "interested") {
    const eligibility = checkStudentEligibility(typedStudent, typedCompany);
    if (!eligibility.eligible) {
      return NextResponse.json(
        {
          error: `You are not eligible for this drive: ${eligibility.reasons.join("; ")}`,
        },
        { status: 400 }
      );
    }

    const requiredAttachments = Array.isArray(typedCompany.special_attachments)
      ? typedCompany.special_attachments.filter(
          (a) => a.requires_student_upload !== false
        )
      : [];
    const missingRequired = requiredAttachments.filter(
      (req) => !mergedDocsMap.has(req.id)
    );
    if (missingRequired.length > 0) {
      return NextResponse.json(
        {
          error: `Please upload the requested special document(s) before applying: ${missingRequired
            .map((m) => m.label || "Special Document")
            .join(", ")}`,
        },
        { status: 400 }
      );
    }
  }

  const { data: saved, error } = await supabase
    .from("company_responses")
    .upsert(
      {
        company_id: companyId,
        student_id: user.id,
        status,
        special_documents: finalSpecialDocs,
      },
      { onConflict: "company_id,student_id" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ response: saved });
}
