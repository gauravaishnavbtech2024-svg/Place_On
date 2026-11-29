import { NextResponse } from "next/server";
import { isAdminEmail, normalizeEmail } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !(await isAdminEmail(user.email))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    drives?: Array<Record<string, unknown>>;
    selections?: Array<Record<string, unknown>>;
    targets?: Array<Record<string, unknown>>;
  };

  const adminEmail = normalizeEmail(user.email);
  const client = createAdminClient() ?? supabase;

  let insertedDrives: unknown[] = [];
  let insertedSelections: unknown[] = [];
  let insertedTargets: unknown[] = [];

  if (Array.isArray(body.drives) && body.drives.length > 0) {
    const rows = body.drives
      .map((d) => ({
        admin_email: adminEmail,
        team_member_name:
          String(d.team_member_name ?? "").trim() || adminEmail,
        company_generated: String(d.company_generated ?? "").trim(),
        category: ["Technical", "Non-tech", "Both"].includes(
          String(d.category ?? "")
        )
          ? String(d.category)
          : "Technical",
        job_title: String(d.job_title ?? "").trim(),
        eligibility: String(d.eligibility ?? "").trim(),
        company_package: String(d.company_package ?? "").trim(),
        drive_date: d.drive_date ? String(d.drive_date).slice(0, 10) : null,
        remarks: String(d.remarks ?? "").trim(),
      }))
      .filter((r) => r.company_generated);

    if (rows.length > 0) {
      const { data, error } = await client
        .from("placement_drives")
        .insert(rows)
        .select("*");
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      insertedDrives = data ?? [];
    }
  }

  if (Array.isArray(body.selections) && body.selections.length > 0) {
    const rows = body.selections.map((s) => ({
      admin_email: adminEmail,
      team_member_name:
        String(s.team_member_name ?? "").trim() || adminEmail,
      company_name: String(s.company_name ?? "").trim(),
      drive_date: s.drive_date ? String(s.drive_date).slice(0, 10) : null,
      total_selections: Math.max(0, Number(s.total_selections ?? 0) || 0),
      tech_core_selections: Math.max(
        0,
        Number(s.tech_core_selections ?? 0) || 0
      ),
      bca_selections: Math.max(0, Number(s.bca_selections ?? 0) || 0),
      mca_selections: Math.max(0, Number(s.mca_selections ?? 0) || 0),
      btech_selections: Math.max(0, Number(s.btech_selections ?? 0) || 0),
      bsc_h_selections: Math.max(0, Number(s.bsc_h_selections ?? 0) || 0),
      bsc_fs_selections: Math.max(0, Number(s.bsc_fs_selections ?? 0) || 0),
      diploma_me_ehv_selections: Math.max(
        0,
        Number(s.diploma_me_ehv_selections ?? 0) || 0
      ),
      remarks: String(s.remarks ?? "").trim(),
    }));

    if (rows.length > 0) {
      const { data, error } = await client
        .from("placement_selections")
        .insert(rows)
        .select("*");
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      insertedSelections = data ?? [];
    }
  }

  if (Array.isArray(body.targets) && body.targets.length > 0) {
    const rows = body.targets
      .map((t) => ({
        admin_email: adminEmail,
        team_member_name:
          String(t.team_member_name ?? "").trim() || adminEmail,
        week_label: String(t.week_label ?? "").trim(),
        target_description: String(t.target_description ?? "").trim(),
        target_count:
          t.target_count !== null && t.target_count !== undefined
            ? Number(t.target_count)
            : null,
        achieved_count: Math.max(0, Number(t.achieved_count ?? 0) || 0),
        status: ["Pending", "In Progress", "Achieved", "Missed"].includes(
          String(t.status ?? "")
        )
          ? String(t.status)
          : "Pending",
      }))
      .filter((r) => r.week_label && r.target_description);

    if (rows.length > 0) {
      const { data, error } = await client
        .from("weekly_targets")
        .insert(rows)
        .select("*");
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      insertedTargets = data ?? [];
    }
  }

  return NextResponse.json({
    drives: insertedDrives,
    selections: insertedSelections,
    targets: insertedTargets,
  });
}
