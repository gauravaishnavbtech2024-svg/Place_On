import { redirect } from "next/navigation";
import { LeadershipDashboardClient } from "@/components/LeadershipDashboardClient";
import { isLeadershipEmail, normalizeEmail } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  AdminProfile,
  Company,
  CompanyResponse,
  PlacementDrive,
  PlacementSelection,
  PreRegisteredStudent,
  StudentPlacement,
  StudentProfile,
  WeeklyTarget,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LeadershipPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !(await isLeadershipEmail(user.email))) {
    redirect("/login/leadership?error=unauthorized_leadership");
  }

  const client = createAdminClient() ?? supabase;

  const [
    { data: companies },
    { data: students },
    { data: responses },
    { data: adminProfiles },
    { data: placementDrives, error: drivesErr },
    { data: placementSelections, error: selErr },
    { data: weeklyTargets, error: targetsErr },
    { data: preRegisteredStudents },
    { data: studentPlacements },
  ] = await Promise.all([
    client
      .from("companies")
      .select("*")
      .order("created_at", { ascending: false }),
    client
      .from("students")
      .select("*")
      .order("updated_at", { ascending: false }),
    client.from("company_responses").select("*"),
    client.from("admin_profiles").select("*"),
    client
      .from("placement_drives")
      .select("*")
      .order("drive_date", { ascending: false }),
    client
      .from("placement_selections")
      .select("*")
      .order("created_at", { ascending: false }),
    client
      .from("weekly_targets")
      .select("*")
      .order("created_at", { ascending: false }),
    client.from("pre_registered_students").select("*"),
    client
      .from("student_placements")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  const migrationRequired = Boolean(drivesErr || selErr || targetsErr);

  return (
    <LeadershipDashboardClient
      viewerEmail={normalizeEmail(user.email)}
      initialCompanies={(companies as Company[]) ?? []}
      initialStudents={(students as StudentProfile[]) ?? []}
      initialResponses={(responses as CompanyResponse[]) ?? []}
      initialAdminProfiles={(adminProfiles as AdminProfile[]) ?? []}
      initialDrives={(placementDrives as PlacementDrive[]) ?? []}
      initialSelections={(placementSelections as PlacementSelection[]) ?? []}
      initialTargets={(weeklyTargets as WeeklyTarget[]) ?? []}
      initialPreRegistered={(preRegisteredStudents as PreRegisteredStudent[]) ?? []}
      initialPlacements={(studentPlacements as StudentPlacement[]) ?? []}
      migrationRequired={migrationRequired}
    />
  );
}
