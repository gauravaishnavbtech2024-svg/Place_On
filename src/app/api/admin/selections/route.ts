import { NextResponse } from "next/server";
import { isAdminEmail, normalizeEmail } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function toCount(val: unknown): number {
  const n = Number(val ?? 0);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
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
  const adminEmail = normalizeEmail(user.email);
  const teamMemberName = String(body.team_member_name ?? "").trim() || adminEmail;

  const bca = toCount(body.bca_selections);
  const mca = toCount(body.mca_selections);
  const btech = toCount(body.btech_selections);
  const bscH = toCount(body.bsc_h_selections);
  const bscFs = toCount(body.bsc_fs_selections);
  const dip = toCount(body.diploma_me_ehv_selections);
  const courseSum = bca + mca + btech + bscH + bscFs + dip;
  const rawTotal = toCount(body.total_selections);
  const totalSelections = rawTotal > 0 ? rawTotal : courseSum;

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client
    .from("placement_selections")
    .insert({
      drive_id: body.drive_id ? String(body.drive_id) : null,
      admin_email: adminEmail,
      team_member_name: teamMemberName,
      company_name: String(body.company_name ?? "").trim(),
      drive_date: body.drive_date ? String(body.drive_date).slice(0, 10) : null,
      total_selections: totalSelections,
      tech_core_selections: toCount(body.tech_core_selections),
      bca_selections: bca,
      mca_selections: mca,
      btech_selections: btech,
      bsc_h_selections: bscH,
      bsc_fs_selections: bscFs,
      diploma_me_ehv_selections: dip,
      remarks: String(body.remarks ?? "").trim(),
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to save selection record." },
      { status: 500 }
    );
  }

  return NextResponse.json({ selection: data });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !(await isAdminEmail(user.email))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const id = String(body.id ?? "").trim();
  if (!id) {
    return NextResponse.json(
      { error: "Selection id is required." },
      { status: 400 }
    );
  }

  const bca = toCount(body.bca_selections);
  const mca = toCount(body.mca_selections);
  const btech = toCount(body.btech_selections);
  const bscH = toCount(body.bsc_h_selections);
  const bscFs = toCount(body.bsc_fs_selections);
  const dip = toCount(body.diploma_me_ehv_selections);
  const courseSum = bca + mca + btech + bscH + bscFs + dip;
  const rawTotal = toCount(body.total_selections);
  const totalSelections = rawTotal > 0 ? rawTotal : courseSum;

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client
    .from("placement_selections")
    .update({
      drive_id: body.drive_id ? String(body.drive_id) : null,
      team_member_name:
        String(body.team_member_name ?? "").trim() || normalizeEmail(user.email),
      company_name: String(body.company_name ?? "").trim(),
      drive_date: body.drive_date ? String(body.drive_date).slice(0, 10) : null,
      total_selections: totalSelections,
      tech_core_selections: toCount(body.tech_core_selections),
      bca_selections: bca,
      mca_selections: mca,
      btech_selections: btech,
      bsc_h_selections: bscH,
      bsc_fs_selections: bscFs,
      diploma_me_ehv_selections: dip,
      remarks: String(body.remarks ?? "").trim(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to update selection record." },
      { status: 500 }
    );
  }

  return NextResponse.json({ selection: data });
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
    return NextResponse.json(
      { error: "Selection id is required." },
      { status: 400 }
    );
  }

  const client = createAdminClient() ?? supabase;
  const { error } = await client
    .from("placement_selections")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
