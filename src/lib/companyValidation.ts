import { PLACEMENT_DRIVE_STATUSES } from "./constants";
import type { PlacementDriveStatus, SpecialAttachment } from "./types";

export interface ValidatedCompanyPayload {
  name: string;
  role: string;
  package_ctc: string;
  location: string;
  description: string;
  deadline: string;
  drive_status: PlacementDriveStatus;
  special_attachments: SpecialAttachment[];
  allowed_courses: string[];
  min_tenth_percentage: number | null;
  min_twelfth_percentage: number | null;
  min_sem_cgpa: number | null;
  no_active_backlogs: boolean;
  min_graduation_percentage: number | null;
}

export function resolveCompanyDriveStatus(company: {
  drive_status?: PlacementDriveStatus | null;
  deadline: string;
}): PlacementDriveStatus {
  if (
    company.drive_status &&
    (PLACEMENT_DRIVE_STATUSES as readonly string[]).includes(company.drive_status)
  ) {
    return company.drive_status;
  }
  return new Date(company.deadline).getTime() > Date.now()
    ? "Registration Open"
    : "Drive Completed";
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

/**
 * Splits a stored role string (comma-separated) into individual trimmed roles.
 */
export function parseCompanyRoles(roleText?: string | null): string[] {
  if (!roleText) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of roleText.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

/**
 * Normalizes an array of job roles into a single comma-separated string.
 */
export function formatCompanyRoles(roles: string[]): string {
  return parseCompanyRoles(roles.join(",")).join(", ");
}

/**
 * Ensures a company package string carries a default "LPA" suffix when not already specified.
 */
export function formatPackageLpa(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/\b(lpa|month|stipend|annum|per\s*annum|pm|k)\b/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed} LPA`;
}

/**
 * Validates and normalizes request body fields for creating or updating a company drive.
 */
export function parseCompanyPayload(
  body: Record<string, unknown>
): { data: ValidatedCompanyPayload } | { error: string } {
  const name = String(body.name ?? "").trim();
  const rawRoles = Array.isArray(body.roles)
    ? body.roles.map(String)
    : [String(body.role ?? "")];
  const role = formatCompanyRoles(rawRoles);
  const packageCtc = formatPackageLpa(String(body.package_ctc ?? ""));
  const location = String(body.location ?? "").trim() || "On-site";
  const description = String(body.description ?? "").trim();
  const deadlineRaw = String(body.deadline ?? "").trim();
  const allowedCourses: string[] = Array.isArray(body.allowed_courses)
    ? body.allowed_courses.map(String).filter(Boolean)
    : [];
  const minTenth = parseOptionalNumber(body.min_tenth_percentage);
  const minTwelfth = parseOptionalNumber(body.min_twelfth_percentage);
  const minSemCgpa = parseOptionalNumber(body.min_sem_cgpa);
  const noActiveBacklogs = body.no_active_backlogs === true;
  const minGraduation = parseOptionalNumber(body.min_graduation_percentage);

  const rawStatus = String(body.drive_status ?? "").trim();
  const driveStatus: PlacementDriveStatus = (
    PLACEMENT_DRIVE_STATUSES as readonly string[]
  ).includes(rawStatus)
    ? (rawStatus as PlacementDriveStatus)
    : "Registration Open";

  const specialAttachments: SpecialAttachment[] = Array.isArray(
    body.special_attachments
  )
    ? (body.special_attachments as Array<Record<string, unknown>>)
        .map((item, idx) => ({
          id: String(item.id ?? `att-${idx}`),
          label: String(item.label ?? "").trim(),
          type: (["text", "link", "file"].includes(String(item.type ?? ""))
            ? String(item.type)
            : "text") as "text" | "link" | "file",
          value: String(item.value ?? "").trim(),
          file_url: item.file_url ? String(item.file_url).trim() : undefined,
          file_name: item.file_name ? String(item.file_name).trim() : undefined,
          requires_student_upload: item.requires_student_upload !== false,
        }))
        .filter((a) => a.label || a.value || a.file_url)
    : [];

  if (!name || !role || !packageCtc || !description || !deadlineRaw) {
    return {
      error:
        "Company name, at least one job role, package, description, and deadline are required.",
    };
  }

  const deadlineDate = new Date(deadlineRaw);
  if (Number.isNaN(deadlineDate.getTime())) {
    return { error: "Invalid deadline date/time." };
  }

  return {
    data: {
      name,
      role,
      package_ctc: packageCtc,
      location,
      description,
      deadline: deadlineDate.toISOString(),
      drive_status: driveStatus,
      special_attachments: specialAttachments,
      allowed_courses: allowedCourses,
      min_tenth_percentage: minTenth,
      min_twelfth_percentage: minTwelfth,
      min_sem_cgpa: minSemCgpa,
      no_active_backlogs: noActiveBacklogs,
      min_graduation_percentage: minGraduation,
    },
  };
}
