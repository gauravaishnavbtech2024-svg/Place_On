import { NextResponse } from "next/server";
import { isAllowedStudentEmail } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { CompanyResponse, StudentSpecialDocument } from "@/lib/types";

const MAX_STUDENT_DOC_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedStudentEmail(user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const companyId = String(formData.get("company_id") ?? "").trim();
  const attachmentId = String(formData.get("attachment_id") ?? "").trim();
  const label = String(formData.get("label") ?? "Special Document").trim();

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please select a document to upload." },
      { status: 400 }
    );
  }
  if (!companyId || !attachmentId) {
    return NextResponse.json(
      { error: "company_id and attachment_id are required." },
      { status: 400 }
    );
  }
  if (file.size > MAX_STUDENT_DOC_SIZE) {
    return NextResponse.json(
      { error: "Uploaded document size must be 10 MB or less." },
      { status: 400 }
    );
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `student-docs/${user.id}/${companyId}/${Date.now()}-${safeName}`;
  const buffer = new Uint8Array(await file.arrayBuffer());

  const client = createAdminClient() ?? supabase;
  const { error: uploadError } = await client.storage
    .from("company-attachments")
    .upload(storagePath, buffer, {
      contentType: file.type || "application/octet-stream",
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const doc: StudentSpecialDocument = {
    attachment_id: attachmentId,
    label: label || "Special Document",
    file_url: `/api/attachments/${storagePath
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`,
    file_name: file.name,
    uploaded_at: new Date().toISOString(),
  };

  // If the student already has a response row for this company, update its special_documents immediately
  const { data: existingResp } = await supabase
    .from("company_responses")
    .select("*")
    .eq("company_id", companyId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (existingResp) {
    const typedExisting = existingResp as CompanyResponse;
    const prevDocs = Array.isArray(typedExisting.special_documents)
      ? typedExisting.special_documents
      : [];
    const mergedDocs = [
      ...prevDocs.filter((d) => d.attachment_id !== attachmentId),
      doc,
    ];
    const { data: updatedResp, error: updateErr } = await supabase
      .from("company_responses")
      .update({ special_documents: mergedDocs })
      .eq("id", typedExisting.id)
      .select("*")
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
    return NextResponse.json({ document: doc, response: updatedResp });
  }

  return NextResponse.json({ document: doc });
}
