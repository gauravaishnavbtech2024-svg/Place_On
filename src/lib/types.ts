import type { CourseName } from "./constants";

export type ScoreType = "CGPA" | "PERCENTAGE";
export type BoardScoreType = "PERCENTAGE" | "CGPA_10" | "CGPA_9_5";

export type PlacementDriveStatus =
  | "Registration Open"
  | "Registration Closed"
  | "Drive in Process"
  | "Drive on Hold"
  | "Drive Completed"
  | "Drive Cancelled";

export interface BacklogEntry {
  semester: number;
  subject: string;
}

export interface SpecialAttachment {
  id: string;
  label: string;
  type: "text" | "link" | "file";
  value: string;
  file_url?: string;
  file_name?: string;
  requires_student_upload?: boolean;
}

export interface StudentSpecialDocument {
  attachment_id: string;
  label: string;
  file_url: string;
  file_name: string;
  uploaded_at: string;
}

export interface SemesterScore {
  semester: number;
  score: number;
}

export interface StudentProfile {
  id: string;
  email: string;
  full_name: string;
  course: CourseName | string;
  branch: string;
  current_year: number;
  current_semester: number;
  score_type: ScoreType;
  semester_scores: SemesterScore[];
  tenth_percentage: number;
  tenth_score_type?: BoardScoreType;
  twelfth_percentage: number;
  twelfth_score_type?: BoardScoreType;
  has_backlog?: boolean;
  backlogs?: BacklogEntry[];
  graduation_degree?: string;
  graduation_score?: number | null;
  graduation_score_type?: BoardScoreType;
  achievements_till_12th: string;
  internships?: string;
  projects?: string;
  resume_path: string | null;
  resume_filename: string | null;
  profile_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Company {
  id: string;
  name: string;
  role: string;
  package_ctc: string;
  location: string;
  description: string;
  deadline: string;
  drive_status?: PlacementDriveStatus;
  special_attachments?: SpecialAttachment[];
  allowed_courses: string[];
  min_tenth_percentage: number | null;
  min_twelfth_percentage: number | null;
  min_sem_cgpa: number | null;
  no_active_backlogs?: boolean;
  min_graduation_percentage?: number | null;
  created_by: string;
  email_sent_count: number;
  created_at: string;
}

export type ResponseStatus = "interested" | "not_interested";

export interface CompanyResponse {
  id: string;
  company_id: string;
  student_id: string;
  status: ResponseStatus;
  special_documents?: StudentSpecialDocument[];
  updated_at: string;
}

export interface AdminWhitelistEntry {
  email: string;
  added_by: string | null;
  created_at: string;
  source?: "env" | "database" | "both";
}

export interface AdminProfile {
  email: string;
  display_name: string;
  updated_at: string;
}

export type DriveCategory = "Technical" | "Non-tech" | "Both";

export interface PlacementDrive {
  id: string;
  company_id: string | null;
  admin_email: string;
  team_member_name: string;
  company_generated: string;
  category: DriveCategory;
  job_title: string;
  eligibility: string;
  company_package: string;
  drive_date: string | null;
  drive_status?: PlacementDriveStatus;
  remarks: string;
  created_at: string;
  updated_at: string;
}

export interface PlacementSelection {
  id: string;
  drive_id: string | null;
  admin_email: string;
  team_member_name: string;
  company_name: string;
  drive_date: string | null;
  total_selections: number;
  tech_core_selections: number;
  bca_selections: number;
  mca_selections: number;
  btech_selections: number;
  bsc_h_selections: number;
  bsc_fs_selections: number;
  diploma_me_ehv_selections: number;
  remarks: string;
  created_at: string;
  updated_at: string;
}

export type WeeklyTargetStatus =
  | "Pending"
  | "In Progress"
  | "Achieved"
  | "Missed";

export interface WeeklyTarget {
  id: string;
  admin_email: string;
  team_member_name: string;
  week_label: string;
  target_description: string;
  target_count: number | null;
  achieved_count: number;
  status: WeeklyTargetStatus;
  created_at: string;
  updated_at: string;
}

export interface PreRegisteredStudent {
  email: string;
  sl_no: number | null;
  full_name: string;
  gender: string | null;
  program: string;
  course: string;
  branch: string;
  current_year: number;
  current_semester: number;
  batch: string | null;
  enrolment_no: string | null;
  contact_personal: string | null;
  contact_parent: string | null;
  personal_email: string | null;
  dob: string | null;
  coordinator: string | null;
  created_at: string;
}

export type StudentPlacementStatus =
  | "Selected"
  | "Not Selected"
  | "Shortlisted"
  | "Offer Accepted";

export interface StudentPlacement {
  id: string;
  student_email: string;
  student_name: string;
  company_id: string | null;
  company_name: string;
  package_ctc: string;
  ctc_lpa: number | null;
  admin_email: string;
  status: StudentPlacementStatus;
  remarks: string;
  created_at: string;
  updated_at: string;
}
