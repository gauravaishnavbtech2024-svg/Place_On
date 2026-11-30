import { redirect } from "next/navigation";
import { StudentDashboardClient } from "@/components/StudentDashboardClient";
import { isAllowedStudentEmail, normalizeEmail } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  Company,
  CompanyResponse,
  PreRegisteredStudent,
  StudentPlacement,
  StudentProfile,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function StudentPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedStudentEmail(user.email)) {
    redirect("/login/student");
  }

  const email = normalizeEmail(user.email);
  const adminClient = createAdminClient() ?? supabase;

  const [{ data: preRegisteredRow }, { data: existingStudent }] =
    await Promise.all([
      adminClient
        .from("pre_registered_students")
        .select("*")
        .eq("email", email)
        .maybeSingle(),
      supabase.from("students").select("*").eq("id", user.id).maybeSingle(),
    ]);

  const preRegistered = (preRegisteredRow as PreRegisteredStudent | null) ?? null;
  let student = existingStudent;

  if (!student) {
    const fullName =
      preRegistered?.full_name ||
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      "";
    const { data: created } = await supabase
      .from("students")
      .upsert(
        {
          id: user.id,
          email,
          full_name: fullName,
          ...(preRegistered
            ? {
                course: preRegistered.course,
                branch: preRegistered.branch,
                current_year: preRegistered.current_year,
                current_semester: preRegistered.current_semester,
              }
            : {}),
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();
    student = created;
  } else if (
    preRegistered &&
    !student.profile_completed &&
    (!student.branch || !student.full_name)
  ) {
    const { data: synced } = await supabase
      .from("students")
      .update({
        full_name: student.full_name || preRegistered.full_name,
        course: preRegistered.course,
        branch: student.branch || preRegistered.branch,
        current_year: preRegistered.current_year,
        current_semester: preRegistered.current_semester,
      })
      .eq("id", user.id)
      .select("*")
      .single();
    if (synced) student = synced;
  }

  const [{ data: companies }, { data: responses }, { data: placements }] =
    await Promise.all([
      supabase
        .from("companies")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("company_responses")
        .select("*")
        .eq("student_id", user.id),
      adminClient
        .from("student_placements")
        .select("*")
        .eq("student_email", email)
        .order("updated_at", { ascending: false }),
    ]);

  const fallbackStudent: StudentProfile = (student as StudentProfile) ?? {
    id: user.id,
    email,
    full_name: "",
    course: "B.Tech",
    branch: "",
    current_year: 1,
    current_semester: 1,
    score_type: "CGPA",
    semester_scores: [],
    tenth_percentage: 0,
    twelfth_percentage: 0,
    achievements_till_12th: "",
    resume_path: null,
    resume_filename: null,
    profile_completed: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <StudentDashboardClient
      initialStudent={fallbackStudent}
      companies={(companies as Company[]) ?? []}
      initialResponses={(responses as CompanyResponse[]) ?? []}
      preRegistered={preRegistered}
      placements={(placements as StudentPlacement[]) ?? []}
    />
  );
}
