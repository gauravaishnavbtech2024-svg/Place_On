import { NextResponse } from "next/server";
import { isAdminEmail, normalizeEmail } from "@/lib/auth";
import { formatPackageLpa } from "@/lib/companyValidation";
import { sendStudentSelectionEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { StudentPlacementStatus } from "@/lib/types";

function parseCtcLpa(ctc: string): number | null {
  const m = ctc.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !(await isAdminEmail(user.email))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const studentEmail = normalizeEmail(String(body.student_email ?? ""));
  const studentName = String(body.student_name ?? "").trim();
  const companyName = String(body.company_name ?? "").trim();
  const packageCtc = formatPackageLpa(String(body.package_ctc ?? ""));
  const rawStatus = String(body.status ?? "");
  const status: StudentPlacementStatus =
    rawStatus === "Not Selected" ||
    rawStatus === "Shortlisted" ||
    rawStatus === "Offer Accepted"
      ? rawStatus
      : "Selected";
  const remarks = String(body.remarks ?? "").trim();

  if (!studentEmail || !companyName) {
    return NextResponse.json(
      { error: "Student email and company name are required." },
      { status: 400 }
    );
  }

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client
    .from("student_placements")
    .upsert(
      {
        student_email: studentEmail,
        student_name: studentName || studentEmail,
        company_id: body.company_id ? String(body.company_id) : null,
        company_name: companyName,
        package_ctc: packageCtc,
        ctc_lpa: parseCtcLpa(packageCtc),
        admin_email: normalizeEmail(user.email),
        status,
        remarks,
      },
      { onConflict: "student_email,company_name" }
    )
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to save student placement." },
      { status: 500 }
    );
  }

  const { origin } = new URL(request.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;
  const emailResult = await sendStudentSelectionEmail({
    studentEmail,
    studentName: studentName || studentEmail,
    companyName,
    packageCtc,
    status,
    remarks,
    appUrl,
  });

  return NextResponse.json({
    placement: data,
    emailSent: emailResult.sent,
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !(await isAdminEmail(user.email))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Placement id is required." }, { status: 400 });
  }

  const client = createAdminClient() ?? supabase;
  const { error } = await client
    .from("student_placements")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
