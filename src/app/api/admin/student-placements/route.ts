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

function parseStatus(raw: unknown): StudentPlacementStatus {
  const s = String(raw ?? "");
  return s === "Not Selected" || s === "Shortlisted" || s === "Offer Accepted"
    ? s
    : "Selected";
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
  const client = createAdminClient() ?? supabase;
  const adminEmail = normalizeEmail(user.email);
  const { origin } = new URL(request.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;

  // Bulk marking support
  if (Array.isArray(body.entries)) {
    const rawEntries = body.entries as Array<Record<string, unknown>>;
    const rows = rawEntries
      .map((entry) => {
        const studentEmail = normalizeEmail(String(entry.student_email ?? ""));
        const studentName = String(entry.student_name ?? "").trim();
        const companyName = String(entry.company_name ?? "").trim();
        const packageCtc = formatPackageLpa(String(entry.package_ctc ?? ""));
        const status = parseStatus(entry.status);
        const remarks = String(entry.remarks ?? "").trim();
        if (!studentEmail || !companyName) return null;
        return {
          student_email: studentEmail,
          student_name: studentName || studentEmail,
          company_id: entry.company_id ? String(entry.company_id) : null,
          company_name: companyName,
          package_ctc: packageCtc,
          ctc_lpa: parseCtcLpa(packageCtc),
          admin_email: adminEmail,
          status,
          remarks,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "No valid placement entries provided." },
        { status: 400 }
      );
    }

    const { data: savedRows, error } = await client
      .from("student_placements")
      .upsert(rows, { onConflict: "student_email,company_name" })
      .select("*");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const emailResults = await Promise.all(
      rows.map((r) =>
        sendStudentSelectionEmail({
          studentEmail: r.student_email,
          studentName: r.student_name,
          companyName: r.company_name,
          packageCtc: r.package_ctc,
          status: r.status,
          remarks: r.remarks,
          appUrl,
        })
      )
    );
    const emailedCount = emailResults.filter((e) => e.sent).length;

    return NextResponse.json({
      placements: savedRows ?? [],
      emailedCount,
    });
  }

  const studentEmail = normalizeEmail(String(body.student_email ?? ""));
  const studentName = String(body.student_name ?? "").trim();
  const companyName = String(body.company_name ?? "").trim();
  const packageCtc = formatPackageLpa(String(body.package_ctc ?? ""));
  const status = parseStatus(body.status);
  const remarks = String(body.remarks ?? "").trim();

  if (!studentEmail || !companyName) {
    return NextResponse.json(
      { error: "Student email and company name are required." },
      { status: 400 }
    );
  }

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
        admin_email: adminEmail,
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
