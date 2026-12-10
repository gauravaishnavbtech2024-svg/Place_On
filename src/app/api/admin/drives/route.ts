import { NextResponse } from "next/server";
import { isAdminEmail, normalizeEmail } from "@/lib/auth";
import { formatPackageLpa } from "@/lib/companyValidation";
import { PLACEMENT_DRIVE_STATUSES } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const VALID_CATEGORIES = new Set(["Technical", "Non-tech", "Both"]);
const VALID_STATUSES = new Set<string>(PLACEMENT_DRIVE_STATUSES);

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

  // Optional bulk sync from existing companies
  if (Array.isArray(body.sync_items)) {
    const items = (body.sync_items as Record<string, unknown>[]).map((item) => ({
      company_id: item.company_id ? String(item.company_id) : null,
      admin_email: normalizeEmail(String(item.admin_email ?? adminEmail)) || adminEmail,
      team_member_name: String(item.team_member_name ?? "").trim() || adminEmail,
      company_generated: String(item.company_generated ?? "").trim(),
      category: VALID_CATEGORIES.has(String(item.category ?? ""))
        ? String(item.category)
        : "Technical",
      job_title: String(item.job_title ?? "").trim(),
      eligibility: String(item.eligibility ?? "").trim(),
      company_package: formatPackageLpa(String(item.company_package ?? "")),
      drive_date: item.drive_date ? String(item.drive_date).slice(0, 10) : null,
      drive_status: VALID_STATUSES.has(String(item.drive_status ?? ""))
        ? String(item.drive_status)
        : "Registration Open",
      remarks: String(item.remarks ?? "").trim(),
    }));

    const validItems = items.filter((i) => i.company_generated);
    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "No valid companies to sync." },
        { status: 400 }
      );
    }

    const { data, error } = await client
      .from("placement_drives")
      .insert(validItems)
      .select("*");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ drives: data ?? [] });
  }

  const companyGenerated = String(body.company_generated ?? "").trim();
  const teamMemberName = String(body.team_member_name ?? "").trim() || adminEmail;
  const category = VALID_CATEGORIES.has(String(body.category ?? ""))
    ? String(body.category)
    : "Technical";

  if (!companyGenerated) {
    return NextResponse.json(
      { error: "Company Generated is required." },
      { status: 400 }
    );
  }

  const { data, error } = await client
    .from("placement_drives")
    .insert({
      company_id: body.company_id ? String(body.company_id) : null,
      admin_email: adminEmail,
      team_member_name: teamMemberName,
      company_generated: companyGenerated,
      category,
      job_title: String(body.job_title ?? "").trim(),
      eligibility: String(body.eligibility ?? "").trim(),
      company_package: formatPackageLpa(String(body.company_package ?? "")),
      drive_date: body.drive_date ? String(body.drive_date).slice(0, 10) : null,
      drive_status: VALID_STATUSES.has(String(body.drive_status ?? ""))
        ? String(body.drive_status)
        : "Registration Open",
      remarks: String(body.remarks ?? "").trim(),
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to save placement drive." },
      { status: 500 }
    );
  }

  return NextResponse.json({ drive: data });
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
    return NextResponse.json({ error: "Drive id is required." }, { status: 400 });
  }

  const companyGenerated = String(body.company_generated ?? "").trim();
  if (!companyGenerated) {
    return NextResponse.json(
      { error: "Company Generated is required." },
      { status: 400 }
    );
  }

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client
    .from("placement_drives")
    .update({
      team_member_name:
        String(body.team_member_name ?? "").trim() || normalizeEmail(user.email),
      company_generated: companyGenerated,
      category: VALID_CATEGORIES.has(String(body.category ?? ""))
        ? String(body.category)
        : "Technical",
      job_title: String(body.job_title ?? "").trim(),
      eligibility: String(body.eligibility ?? "").trim(),
      company_package: formatPackageLpa(String(body.company_package ?? "")),
      drive_date: body.drive_date ? String(body.drive_date).slice(0, 10) : null,
      drive_status: VALID_STATUSES.has(String(body.drive_status ?? ""))
        ? String(body.drive_status)
        : "Registration Open",
      remarks: String(body.remarks ?? "").trim(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to update placement drive." },
      { status: 500 }
    );
  }

  return NextResponse.json({ drive: data });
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
    return NextResponse.json({ error: "Drive id is required." }, { status: 400 });
  }

  const client = createAdminClient() ?? supabase;
  const { error } = await client.from("placement_drives").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
