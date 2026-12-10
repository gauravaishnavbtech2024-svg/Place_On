import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path } = await context.params;
  const storagePath = decodeURIComponent((path ?? []).join("/"));
  if (!storagePath) {
    return NextResponse.json({ error: "Missing file path." }, { status: 400 });
  }

  const client = createAdminClient() ?? supabase;
  const { data, error } = await client.storage
    .from("company-attachments")
    .download(storagePath);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Attachment not found." },
      { status: 404 }
    );
  }

  const filename = storagePath.replace(/^\d+-/, "");
  const arrayBuffer = await data.arrayBuffer();
  return new NextResponse(arrayBuffer, {
    headers: {
      "Content-Type": data.type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
