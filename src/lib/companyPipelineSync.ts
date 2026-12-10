import { formatPackageLpa, resolveCompanyDriveStatus } from "./companyValidation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Company, PlacementDrive } from "./types";

function buildEligibilitySummary(company: Company): string {
  const parts: string[] = [];
  if (company.allowed_courses?.length) {
    parts.push(company.allowed_courses.join("/"));
  } else {
    parts.push("All Courses");
  }
  if (company.min_tenth_percentage !== null) {
    parts.push(`10th>=${company.min_tenth_percentage}%`);
  }
  if (company.min_twelfth_percentage !== null) {
    parts.push(`12th>=${company.min_twelfth_percentage}%`);
  }
  if (company.min_sem_cgpa !== null) {
    parts.push(`CGPA>=${company.min_sem_cgpa}`);
  }
  if (company.no_active_backlogs) {
    parts.push("0 Backlogs");
  }
  if (
    company.min_graduation_percentage !== null &&
    company.min_graduation_percentage !== undefined
  ) {
    parts.push(`Grad>=${company.min_graduation_percentage}%`);
  }
  return parts.join(" | ");
}

/**
 * Automatically creates or updates the matching `placement_drives` row whenever
 * a Placement Officer posts or edits a company drive.
 */
export async function syncCompanyToPipelineDrive(
  client: SupabaseClient,
  company: Company,
  fallbackAdminEmail: string
): Promise<PlacementDrive | null> {
  try {
    const adminEmail = (company.created_by || fallbackAdminEmail).toLowerCase();
    const { data: profile } = await client
      .from("admin_profiles")
      .select("display_name")
      .eq("email", adminEmail)
      .maybeSingle();

    const teamMemberName =
      (profile as { display_name?: string } | null)?.display_name?.trim() ||
      adminEmail;

    const driveDate = company.description?.includes("[DRIVE_DATE_TBD]")
      ? null
      : company.deadline
      ? company.deadline.slice(0, 10)
      : null;

    const driveStatus = resolveCompanyDriveStatus(company);
    const eligibility = buildEligibilitySummary(company);
    const companyPackage = formatPackageLpa(company.package_ctc);

    const { data: existing } = await client
      .from("placement_drives")
      .select("*")
      .eq("company_id", company.id)
      .maybeSingle();

    if (existing) {
      const { data: updated } = await client
        .from("placement_drives")
        .update({
          company_generated: company.name,
          job_title: company.role,
          eligibility,
          company_package: companyPackage,
          drive_date: driveDate,
          drive_status: driveStatus,
        })
        .eq("id", (existing as PlacementDrive).id)
        .select("*")
        .single();
      return (updated as PlacementDrive | null) ?? null;
    }

    const { data: inserted } = await client
      .from("placement_drives")
      .insert({
        company_id: company.id,
        admin_email: adminEmail,
        team_member_name: teamMemberName,
        company_generated: company.name,
        category: "Technical",
        job_title: company.role,
        eligibility,
        company_package: companyPackage,
        drive_date: driveDate,
        drive_status: driveStatus,
        remarks: "",
      })
      .select("*")
      .single();

    return (inserted as PlacementDrive | null) ?? null;
  } catch {
    // Non-fatal if placement_drives table hasn't been migrated yet
    return null;
  }
}
