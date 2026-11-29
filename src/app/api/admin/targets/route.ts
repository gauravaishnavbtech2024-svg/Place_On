import { NextResponse } from "next/server";
import { isAdminEmail, normalizeEmail } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const VALID_STATUSES = new Set(["Pending", "In Progress", "Achieved", "Missed"]);

function toOptionalCount(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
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
  const weekLabel = String(body.week_label ?? "").trim();
  const targetDescription = String(body.target_description ?? "").trim();

  if (!weekLabel || !targetDescription) {
    return NextResponse.json(
      { error: "Week and Target are required." },
      { status: 400 }
    );
  }

  const status = VALID_STATUSES.has(String(body.status ?? ""))
    ? String(body.status)
    : "Pending";

  const numMatch = targetDescription.match(/\d+/);
  const targetCount =
    toOptionalCount(body.target_count) ??
    (numMatch ? Number(numMatch[0]) : null);

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client
    .from("weekly_targets")
    .insert({
      admin_email: adminEmail,
      team_member_name: teamMemberName,
      week_label: weekLabel,
      target_description: targetDescription,
      target_count: targetCount,
      achieved_count: toOptionalCount(body.achieved_count) ?? 0,
      status,
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to save weekly target." },
      { status: 500 }
    );
  }

  return NextResponse.json({ target: data });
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
      { error: "Target id is required." },
      { status: 400 }
    );
  }

  const weekLabel = String(body.week_label ?? "").trim();
  const targetDescription = String(body.target_description ?? "").trim();
  if (!weekLabel || !targetDescription) {
    return NextResponse.json(
      { error: "Week and Target are required." },
      { status: 400 }
    );
  }

  const status = VALID_STATUSES.has(String(body.status ?? ""))
    ? String(body.status)
    : "Pending";

  const numMatch = targetDescription.match(/\d+/);
  const targetCount =
    toOptionalCount(body.target_count) ??
    (numMatch ? Number(numMatch[0]) : null);

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client
    .from("weekly_targets")
    .update({
      team_member_name:
        String(body.team_member_name ?? "").trim() || normalizeEmail(user.email),
      week_label: weekLabel,
      target_description: targetDescription,
      target_count: targetCount,
      achieved_count: toOptionalCount(body.achieved_count) ?? 0,
      status,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to update weekly target." },
      { status: 500 }
    );
  }

  return NextResponse.json({ target: data });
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
      { error: "Target id is required." },
      { status: 400 }
    );
  }

  const client = createAdminClient() ?? supabase;
  const { error } = await client.from("weekly_targets").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
