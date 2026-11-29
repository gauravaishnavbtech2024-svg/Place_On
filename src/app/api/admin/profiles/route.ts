import { NextResponse } from "next/server";
import { isAdminEmail, isLeadershipEmail, normalizeEmail } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (
    !user ||
    (!(await isAdminEmail(user.email)) && !(await isLeadershipEmail(user.email)))
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const targetEmail = normalizeEmail(
    String(body.email ?? user.email ?? "")
  );
  const displayName = String(body.display_name ?? "").trim();

  if (!targetEmail || !displayName) {
    return NextResponse.json(
      { error: "Admin email and display name are required." },
      { status: 400 }
    );
  }

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client
    .from("admin_profiles")
    .upsert(
      { email: targetEmail, display_name: displayName },
      { onConflict: "email" }
    )
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Failed to save admin display name." },
      { status: 500 }
    );
  }

  return NextResponse.json({ profile: data });
}
