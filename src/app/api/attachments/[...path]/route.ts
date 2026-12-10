import { NextResponse } from "next/server";
import { isAdminEmail, isLeadershipEmail } from "@/lib/auth";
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
  if (!storagePath || storagePath.includes("..")) {
    return NextResponse.json({ error: "Missing file path." }, { status: 400 });
  }

  // Student-uploaded documents live under student-docs/<studentId>/<companyId>/...
  if (storagePath.startsWith("student-docs/")) {
    const parts = storagePath.split("/");
    const ownerStudentId = parts[1];
    const isStaff =
      (await isAdminEmail(user.email)) || (await isLeadershipEmail(user.email));
    if (!isStaff && user.id !== ownerStudentId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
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

  const rawFilename = storagePath.split("/").pop() || "document";
  const filename = rawFilename.replace(/^\d+-/, "");
  const arrayBuffer = await data.arrayBuffer();
  return new NextResponse(arrayBuffer, {
    headers: {
      "Content-Type": data.type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
