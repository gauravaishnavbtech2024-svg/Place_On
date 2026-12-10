"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  Loader2,
  Mail,
  MapPin,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AppHeader } from "./AppHeader";
import { AdminPipelineManager } from "./AdminPipelineManager";
import { SignOutButton } from "./SignOutButton";
import { CompanySortSelect } from "./CompanySortSelect";
import { UnifiedStudentDirectory } from "./UnifiedStudentDirectory";
import { sortCompanies, type CompanySortOption } from "@/lib/companySort";
import {
  parseCompanyRoles,
  resolveCompanyDriveStatus,
} from "@/lib/companyValidation";
import { COURSES, PLACEMENT_DRIVE_STATUSES } from "@/lib/constants";
import { formatDateOnly, formatDateTime } from "@/lib/dateFormat";
import { formatBoardScore, formatSemesterScores } from "@/lib/eligibility";
import { downloadInterestedStudentsPdf } from "@/lib/pdf";
import { exportAppliedStudentsExcel } from "@/lib/placementExcel";
import type {
  AdminProfile,
  Company,
  CompanyResponse,
  PlacementDrive,
  PlacementDriveStatus,
  PlacementSelection,
  PreRegisteredStudent,
  SpecialAttachment,
  StudentPlacement,
  StudentPlacementStatus,
  StudentProfile,
  WeeklyTarget,
} from "@/lib/types";

interface AdminDashboardClientProps {
  adminEmail: string;
  initialCompanies: Company[];
  initialStudents: StudentProfile[];
  initialResponses: CompanyResponse[];
  initialAdminProfiles?: AdminProfile[];
  initialDrives?: PlacementDrive[];
  initialSelections?: PlacementSelection[];
  initialTargets?: WeeklyTarget[];
  initialPreRegistered?: PreRegisteredStudent[];
  initialPlacements?: StudentPlacement[];
  migrationRequired?: boolean;
}

export function AdminDashboardClient({
  adminEmail,
  initialCompanies,
  initialStudents,
  initialResponses,
  initialAdminProfiles = [],
  initialDrives = [],
  initialSelections = [],
  initialTargets = [],
  initialPreRegistered = [],
  initialPlacements = [],
  migrationRequired = false,
}: AdminDashboardClientProps) {
  const [companies, setCompanies] = useState<Company[]>(initialCompanies);
  const [students] = useState<StudentProfile[]>(initialStudents);
  const [responses] = useState<CompanyResponse[]>(initialResponses);
  const [adminProfiles, setAdminProfiles] =
    useState<AdminProfile[]>(initialAdminProfiles);
  const [drives, setDrives] = useState<PlacementDrive[]>(initialDrives);
  const [selections, setSelections] =
    useState<PlacementSelection[]>(initialSelections);
  const [targets, setTargets] = useState<WeeklyTarget[]>(initialTargets);
  const [placements, setPlacements] =
    useState<StudentPlacement[]>(initialPlacements);

  const [activeTab, setActiveTab] = useState<
    "companies" | "students" | "pipeline"
  >("companies");
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    initialCompanies[0]?.id ?? null
  );
  const [companySortBy, setCompanySortBy] =
    useState<CompanySortOption>("posted_desc");
  const [driveStatusFilter, setDriveStatusFilter] = useState<string>("ALL");

  // Post / Edit Company Modal State
  const [showPostModal, setShowPostModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [companyRoles, setCompanyRoles] = useState<string[]>([""]);
  const [packageCtc, setPackageCtc] = useState("");
  const [location, setLocation] = useState("");
  const [deadline, setDeadline] = useState("");
  const [driveStatus, setDriveStatus] =
    useState<PlacementDriveStatus>("Registration Open");
  const [specialAttachments, setSpecialAttachments] = useState<
    SpecialAttachment[]
  >([]);
  const [uploadingAttId, setUploadingAttId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [allowedCourses, setAllowedCourses] = useState<string[]>([]);
  const [minTenth, setMinTenth] = useState("");
  const [minTwelfth, setMinTwelfth] = useState("");
  const [minSemCgpa, setMinSemCgpa] = useState("");
  const [noActiveBacklogs, setNoActiveBacklogs] = useState(false);
  const [minGraduation, setMinGraduation] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [postingCompany, setPostingCompany] = useState(false);
  const [applicantNameSort, setApplicantNameSort] = useState<
    "none" | "asc" | "desc"
  >("none");
  const [selectedApplicantIds, setSelectedApplicantIds] = useState<string[]>(
    []
  );
  const [bulkMarking, setBulkMarking] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const responseByCompanyStudent = useMemo(() => {
    const map = new Map<string, CompanyResponse>();
    for (const r of responses) {
      map.set(`${r.company_id}:${r.student_id}`, r);
    }
    return map;
  }, [responses]);

  const studentById = useMemo(() => {
    const map = new Map<string, StudentProfile>();
    for (const s of students) {
      map.set(s.id, s);
    }
    return map;
  }, [students]);

  const countsByCompany = useMemo(() => {
    const map = new Map<
      string,
      { interested: StudentProfile[]; notInterestedCount: number }
    >();
    for (const c of companies) {
      map.set(c.id, { interested: [], notInterestedCount: 0 });
    }
    for (const r of responses) {
      const entry = map.get(r.company_id);
      if (!entry) continue;
      if (r.status === "interested") {
        const student = studentById.get(r.student_id);
        if (student) entry.interested.push(student);
      } else if (r.status === "not_interested") {
        entry.notInterestedCount += 1;
      }
    }
    return map;
  }, [companies, responses, studentById]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) ?? null,
    [companies, selectedCompanyId]
  );

  const sortedCompanies = useMemo(() => {
    const filtered =
      driveStatusFilter === "ALL"
        ? companies
        : companies.filter(
            (c) => resolveCompanyDriveStatus(c) === driveStatusFilter
          );
    return sortCompanies(filtered, companySortBy);
  }, [companies, companySortBy, driveStatusFilter]);

  const selectedInterestedStudents = useMemo(() => {
    if (!selectedCompany) return [];
    const list = [...(countsByCompany.get(selectedCompany.id)?.interested ?? [])];
    if (applicantNameSort === "asc") {
      list.sort((a, b) =>
        (a.full_name || a.email).localeCompare(b.full_name || b.email)
      );
    } else if (applicantNameSort === "desc") {
      list.sort((a, b) =>
        (b.full_name || b.email).localeCompare(a.full_name || a.email)
      );
    }
    return list;
  }, [selectedCompany, countsByCompany, applicantNameSort]);

  const selectedApplicantResponsesByStudentId = useMemo(() => {
    const map = new Map<string, CompanyResponse>();
    if (!selectedCompany) return map;
    for (const r of responses) {
      if (r.company_id === selectedCompany.id) {
        map.set(r.student_id, r);
      }
    }
    return map;
  }, [selectedCompany, responses]);

  const completedStudentsCount = useMemo(
    () => students.filter((s) => s.profile_completed).length,
    [students]
  );

  const totalInterestedCount = useMemo(
    () => responses.filter((r) => r.status === "interested").length,
    [responses]
  );

  function toggleCourseSelection(courseName: string) {
    setAllowedCourses((prev) =>
      prev.includes(courseName)
        ? prev.filter((c) => c !== courseName)
        : [...prev, courseName]
    );
  }

  function toDateTimeLocalValue(isoString: string): string {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    const offsetMinutes = date.getTimezoneOffset();
    const local = new Date(date.getTime() - offsetMinutes * 60 * 1000);
    return local.toISOString().slice(0, 16);
  }

  function openCreateModal() {
    setEditingCompany(null);
    setCompanyName("");
    setCompanyRoles([""]);
    setPackageCtc("");
    setLocation("");
    setDeadline("");
    setDriveStatus("Registration Open");
    setSpecialAttachments([]);
    setDescription("");
    setAllowedCourses([]);
    setMinTenth("");
    setMinTwelfth("");
    setMinSemCgpa("");
    setNoActiveBacklogs(false);
    setMinGraduation("");
    setSendEmail(true);
    setShowPostModal(true);
  }

  function openEditModal(company: Company) {
    const parsedRoles = parseCompanyRoles(company.role);
    setEditingCompany(company);
    setCompanyName(company.name);
    setCompanyRoles(parsedRoles.length > 0 ? parsedRoles : [""]);
    setPackageCtc(company.package_ctc);
    setLocation(company.location);
    setDeadline(toDateTimeLocalValue(company.deadline));
    setDriveStatus(resolveCompanyDriveStatus(company));
    setSpecialAttachments(
      Array.isArray(company.special_attachments)
        ? company.special_attachments
        : []
    );
    setDescription(company.description);
    setAllowedCourses(company.allowed_courses ?? []);
    setMinTenth(
      company.min_tenth_percentage !== null
        ? String(company.min_tenth_percentage)
        : ""
    );
    setMinTwelfth(
      company.min_twelfth_percentage !== null
        ? String(company.min_twelfth_percentage)
        : ""
    );
    setMinSemCgpa(
      company.min_sem_cgpa !== null ? String(company.min_sem_cgpa) : ""
    );
    setNoActiveBacklogs(Boolean(company.no_active_backlogs));
    setMinGraduation(
      company.min_graduation_percentage !== null &&
        company.min_graduation_percentage !== undefined
        ? String(company.min_graduation_percentage)
        : ""
    );
    setSendEmail(false);
    setShowPostModal(true);
  }

  function addSpecialAttachment() {
    setSpecialAttachments((prev) => [
      ...prev,
      {
        id: `att-${Date.now()}-${prev.length}`,
        label: "",
        type: "text",
        value: "",
        requires_student_upload: true,
      },
    ]);
  }

  async function handleAttachmentUpload(attId: string, file: File | null) {
    if (!file) return;
    setUploadingAttId(attId);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/attachments", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (res.ok && json.file_url) {
        setSpecialAttachments((prev) =>
          prev.map((a) =>
            a.id === attId
              ? {
                  ...a,
                  type: "file",
                  file_url: json.file_url,
                  file_name: json.file_name,
                  label: a.label || json.file_name,
                }
              : a
          )
        );
      } else {
        setBanner({
          type: "error",
          text: json.error || "Failed to upload attachment.",
        });
      }
    } finally {
      setUploadingAttId(null);
    }
  }

  async function handleQuickDriveStatusChange(
    company: Company,
    nextStatus: PlacementDriveStatus
  ) {
    const res = await fetch(`/api/admin/companies/${company.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: company.name,
        role: company.role,
        package_ctc: company.package_ctc,
        location: company.location,
        deadline: company.deadline,
        description: company.description,
        drive_status: nextStatus,
        special_attachments: company.special_attachments ?? [],
        allowed_courses: company.allowed_courses ?? [],
        min_tenth_percentage: company.min_tenth_percentage,
        min_twelfth_percentage: company.min_twelfth_percentage,
        min_sem_cgpa: company.min_sem_cgpa,
        no_active_backlogs: Boolean(company.no_active_backlogs),
        min_graduation_percentage: company.min_graduation_percentage ?? null,
        send_email: false,
      }),
    });
    const json = await res.json();
    if (res.ok && json.company) {
      setCompanies((prev) =>
        prev.map((c) => (c.id === company.id ? json.company : c))
      );
      if (json.syncedDrive) {
        const sd = json.syncedDrive as PlacementDrive;
        setDrives((prev) =>
          prev.some((d) => d.id === sd.id)
            ? prev.map((d) => (d.id === sd.id ? sd : d))
            : [sd, ...prev]
        );
      }
      setBanner({
        type: "success",
        text: `Updated "${company.name}" status to ${nextStatus}.`,
      });
    }
  }

  async function handleBulkMark(status: StudentPlacementStatus) {
    if (!selectedCompany || selectedApplicantIds.length === 0) return;
    setBulkMarking(true);
    setBanner(null);
    try {
      const targetStudents = selectedInterestedStudents.filter((s) =>
        selectedApplicantIds.includes(s.id)
      );
      const res = await fetch("/api/admin/student-placements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: targetStudents.map((s) => ({
            student_email: s.email,
            student_name: s.full_name,
            company_id: selectedCompany.id,
            company_name: selectedCompany.name,
            package_ctc: selectedCompany.package_ctc,
            status,
          })),
        }),
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json.placements)) {
        const updated = json.placements as StudentPlacement[];
        const updatedIds = new Set(updated.map((x) => x.id));
        setPlacements((prev) => [
          ...updated,
          ...prev.filter((x) => !updatedIds.has(x.id)),
        ]);
        setSelectedApplicantIds([]);
        setBanner({
          type: "success",
          text: `Marked ${updated.length} student(s) as ${status} for ${selectedCompany.name} (${json.emailedCount ?? 0} email(s) sent).`,
        });
      } else {
        setBanner({
          type: "error",
          text: json.error || "Failed to update placement results.",
        });
      }
    } catch {
      setBanner({
        type: "error",
        text: "Network error during bulk marking.",
      });
    } finally {
      setBulkMarking(false);
    }
  }

  function updateRoleAt(index: number, value: string) {
    setCompanyRoles((prev) =>
      prev.map((item, idx) => (idx === index ? value : item))
    );
  }

  function addRoleField() {
    setCompanyRoles((prev) => [...prev, ""]);
  }

  function removeRoleAt(index: number) {
    setCompanyRoles((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
    );
  }

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    setPostingCompany(true);
    setBanner(null);

    const isEditing = editingCompany !== null;
    const endpoint = isEditing
      ? `/api/admin/companies/${editingCompany.id}`
      : "/api/admin/companies";

    try {
      const res = await fetch(endpoint, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: companyName,
          roles: companyRoles,
          package_ctc: packageCtc,
          location,
          deadline,
          description,
          drive_status: driveStatus,
          special_attachments: specialAttachments,
          allowed_courses: allowedCourses,
          min_tenth_percentage: minTenth || null,
          min_twelfth_percentage: minTwelfth || null,
          min_sem_cgpa: minSemCgpa || null,
          no_active_backlogs: noActiveBacklogs,
          min_graduation_percentage: minGraduation || null,
          send_email: sendEmail,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text:
            json.error ||
            (isEditing
              ? "Could not update company listing."
              : "Could not create company listing."),
        });
      } else {
        const saved = json.company as Company;
        if (isEditing) {
          setCompanies((prev) =>
            prev.map((c) => (c.id === saved.id ? saved : c))
          );
        } else {
          setCompanies((prev) => [saved, ...prev]);
          setSelectedCompanyId(saved.id);
        }
        if (json.syncedDrive) {
          const sd = json.syncedDrive as PlacementDrive;
          setDrives((prev) =>
            prev.some((d) => d.id === sd.id)
              ? prev.map((d) => (d.id === sd.id ? sd : d))
              : [sd, ...prev]
          );
        }
        setShowPostModal(false);
        setEditingCompany(null);

        const emailInfo = json.emailResult;
        const emailNote = emailInfo
          ? emailInfo.skippedReason
            ? ` (${emailInfo.skippedReason})`
            : ` Automated email sent to ${emailInfo.sentCount ?? 0} registered student(s).`
          : "";

        setBanner({
          type: "success",
          text: isEditing
            ? `Updated "${saved.name}" successfully.${emailNote}`
            : `Listed "${saved.name}" successfully.${emailNote}`,
        });
      }
    } catch {
      setBanner({
        type: "error",
        text: isEditing
          ? "Network error while updating company."
          : "Network error while posting company.",
      });
    } finally {
      setPostingCompany(false);
    }
  }

  async function handleDeleteCompany(id: string, name: string) {
    if (
      !window.confirm(
        `Delete "${name}" and all student responses for this drive?`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/admin/companies/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCompanies((prev) => {
        const next = prev.filter((c) => c.id !== id);
        if (selectedCompanyId === id) {
          setSelectedCompanyId(next[0]?.id ?? null);
        }
        return next;
      });
      setBanner({ type: "success", text: `Removed "${name}".` });
    }
  }

  return (
    <div className="min-h-screen bg-[#fdfeff]">
      {/* Header */}
      <AppHeader
        href="/admin"
        subtitle="Placement Officer Portal"
        maxWidthClass="max-w-7xl"
        rightContent={
          <>
            <div className="hidden lg:flex flex-col items-end">
              <span className="text-xs font-semibold text-[#d7201c]">
                Placement Officer
              </span>
              <span className="text-xs text-slate-500">{adminEmail}</span>
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f228c] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#fdfeff] shadow-sm hover:bg-[#23186d] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Post Company
            </button>

            <SignOutButton />
          </>
        }
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        {banner && (
          <div
            className={`flex items-start justify-between gap-3 rounded-xl border p-4 text-sm ${
              banner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === "success" ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0 text-red-500 mt-0.5" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Registered Students
              </span>
              <Users className="h-5 w-5 text-[#2f228c]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#18162b]">
              {students.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {completedStudentsCount} completed profile &amp; CV
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Listed Companies
              </span>
              <Building2 className="h-5 w-5 text-[#d7201c]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#18162b]">
              {companies.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {
                companies.filter(
                  (c) => resolveCompanyDriveStatus(c) === "Registration Open"
                ).length
              }{" "}
              currently open for applications
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Applied Applications
              </span>
              <FileDown className="h-5 w-5 text-[#2f228c]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#18162b]">
              {totalInterestedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Exportable as PDF per company
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("companies")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "companies"
                ? "border-[#2f228c] text-[#2f228c]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Building2 className="h-4 w-4" />
            Companies &amp; Applied Lists
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("students")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "students"
                ? "border-[#2f228c] text-[#2f228c]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Users className="h-4 w-4" />
            All Registered Students ({students.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pipeline")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "pipeline"
                ? "border-[#2f228c] text-[#2f228c]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <FileDown className="h-4 w-4" />
            Pipeline, Selections &amp; Targets ({drives.length})
          </button>
        </div>

        {activeTab === "pipeline" && (
          <AdminPipelineManager
            adminEmail={adminEmail}
            companies={companies}
            adminProfiles={adminProfiles}
            drives={drives}
            selections={selections}
            targets={targets}
            migrationRequired={migrationRequired}
            onAdminProfilesChange={setAdminProfiles}
            onDrivesChange={setDrives}
            onSelectionsChange={setSelections}
            onTargetsChange={setTargets}
          />
        )}

        {/* TAB 1: COMPANIES & INTERESTED STUDENTS */}
        {activeTab === "companies" && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Company List */}
            <div className="lg:col-span-4 space-y-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                    Company Drives
                  </h2>
                  <div className="flex items-center gap-2">
                    <CompanySortSelect
                      value={companySortBy}
                      onChange={setCompanySortBy}
                    />
                    <button
                      type="button"
                      onClick={openCreateModal}
                      className="text-xs font-semibold text-[#2f228c] hover:underline cursor-pointer"
                    >
                      + Add New
                    </button>
                  </div>
                </div>
                <select
                  aria-label="Filter by drive status"
                  value={driveStatusFilter}
                  onChange={(e) => setDriveStatusFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">All Drive Statuses</option>
                  {PLACEMENT_DRIVE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {sortedCompanies.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-[#fdfeff] p-8 text-center">
                  <Building2 className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-[#18162b]">
                    No companies posted yet
                  </p>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="mt-3 rounded-lg bg-[#2f228c] px-3.5 py-2 text-xs font-semibold text-[#fdfeff] hover:bg-[#23186d] cursor-pointer"
                  >
                    Post First Company
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortedCompanies.map((company) => {
                    const stats = countsByCompany.get(company.id);
                    const interestedCount = stats?.interested.length ?? 0;
                    const cStatus = resolveCompanyDriveStatus(company);
                    const isSelected = selectedCompany?.id === company.id;

                    return (
                      <button
                        key={company.id}
                        type="button"
                        onClick={() => setSelectedCompanyId(company.id)}
                        className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#2f228c] bg-[#2f228c]/[0.04] ring-2 ring-[#2f228c]/15 shadow-sm"
                            : "border-slate-200 bg-[#fdfeff] hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-[#18162b]">
                              {company.name}
                            </h3>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {parseCompanyRoles(company.role).map((r) => (
                                <span
                                  key={r}
                                  className="inline-block rounded-md bg-[#2f228c]/[0.08] px-1.5 py-0.5 text-[11px] font-semibold text-[#2f228c]"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              cStatus === "Registration Open"
                                ? "bg-emerald-100 text-emerald-700"
                                : cStatus === "Drive in Process"
                                ? "bg-blue-100 text-blue-700"
                                : cStatus === "Drive on Hold"
                                ? "bg-amber-100 text-amber-700"
                                : cStatus === "Drive Cancelled"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {cStatus}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                          <span className="font-semibold text-emerald-700">
                            {interestedCount} Applied
                          </span>
                          <span className="text-slate-400">
                            {company.package_ctc}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                          <span>Posted {formatDateOnly(company.created_at)}</span>
                          <span>
                            {company.description.includes("[DRIVE_DATE_TBD]")
                              ? "Drive Date: TBD"
                              : `Due ${formatDateOnly(company.deadline)}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Detail Panel */}
            <div className="lg:col-span-8">
              {selectedCompany ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                    <div>
                      <h2 className="text-2xl font-bold text-[#18162b]">
                        {selectedCompany.name}
                      </h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {parseCompanyRoles(selectedCompany.role).map((r) => (
                          <span
                            key={r}
                            className="inline-block rounded-lg bg-[#2f228c]/[0.08] px-2.5 py-0.5 text-xs font-semibold text-[#2f228c]"
                          >
                            {r}
                          </span>
                        ))}
                        <span className="text-sm font-semibold text-[#d7201c]">
                          &bull; {selectedCompany.package_ctc}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {selectedCompany.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                          {selectedCompany.description.includes("[DRIVE_DATE_TBD]")
                            ? "Drive Date: To Be Decided"
                            : `Deadline: ${formatDateTime(selectedCompany.deadline)}`}
                        </span>
                        <span className="text-slate-500">
                          Posted: {formatDateTime(selectedCompany.created_at)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          Emailed to {selectedCompany.email_sent_count} students
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={selectedInterestedStudents.length === 0}
                        onClick={() =>
                          downloadInterestedStudentsPdf(
                            selectedCompany,
                            selectedInterestedStudents,
                            window.location.origin,
                            selectedApplicantResponsesByStudentId
                          )
                        }
                        className="inline-flex items-center gap-2 rounded-xl bg-[#2f228c] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#fdfeff] shadow-sm hover:bg-[#23186d] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                        Applied PDF
                      </button>

                      <button
                        type="button"
                        disabled={selectedInterestedStudents.length === 0}
                        onClick={() =>
                          exportAppliedStudentsExcel({
                            company: selectedCompany,
                            students: selectedInterestedStudents,
                            responseByStudentId:
                              selectedApplicantResponsesByStudentId,
                            placements,
                            appOrigin: window.location.origin,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                        Applied Excel
                      </button>

                      <select
                        aria-label="Drive status"
                        value={resolveCompanyDriveStatus(selectedCompany)}
                        onChange={(e) =>
                          void handleQuickDriveStatusChange(
                            selectedCompany,
                            e.target.value as PlacementDriveStatus
                          )
                        }
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                      >
                        {PLACEMENT_DRIVE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => openEditModal(selectedCompany)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-[#fdfeff] px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteCompany(
                            selectedCompany.id,
                            selectedCompany.name
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#d7201c]/30 bg-[#d7201c]/[0.07] px-3 py-2.5 text-xs font-semibold text-[#d7201c] hover:bg-[#d7201c]/15 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 whitespace-pre-line">
                    {selectedCompany.description
                      .replace("[DRIVE_DATE_TBD] | ", "")
                      .replace("[DRIVE_DATE_TBD]", "")}
                  </p>

                  {Array.isArray(selectedCompany.special_attachments) &&
                    selectedCompany.special_attachments.length > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
                        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800">
                          <Paperclip className="h-3.5 w-3.5" />
                          Special Attachments ({selectedCompany.special_attachments.length})
                        </p>
                        <div className="space-y-1.5 text-xs">
                          {selectedCompany.special_attachments.map((att) => (
                            <div key={att.id} className="rounded-lg bg-white/80 p-2.5 border border-amber-100 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-slate-900">
                                  {att.label || "Special Requirement"}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    att.requires_student_upload !== false
                                      ? "bg-amber-100 text-amber-900"
                                      : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {att.requires_student_upload !== false
                                    ? "Student Upload Required"
                                    : "Reference Only"}
                                </span>
                              </div>
                              {att.value && (
                                <div className="text-slate-700">{att.value}</div>
                              )}
                              {att.file_url && (
                                <a
                                  href={att.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[#2f228c] hover:underline"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  {att.file_name || "View File"}
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Applied Students Table */}
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        Applied Students ({selectedInterestedStudents.length})
                      </h3>
                      {selectedApplicantIds.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#2f228c]/20 bg-[#2f228c]/[0.05] px-3 py-1.5 text-xs">
                          <span className="font-semibold text-[#2f228c]">
                            {selectedApplicantIds.length} selected:
                          </span>
                          {(
                            [
                              "Shortlisted",
                              "Selected",
                              "Offer Accepted",
                              "Not Selected",
                            ] as StudentPlacementStatus[]
                          ).map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={bulkMarking}
                              onClick={() => void handleBulkMark(st)}
                              className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                            >
                              {bulkMarking ? "..." : `Mark ${st}`}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {selectedInterestedStudents.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center text-sm text-slate-500">
                        No students have applied for{" "}
                        {selectedCompany.name} yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                          <thead className="bg-slate-50 text-slate-700">
                            <tr>
                              <th className="px-3 py-2.5 font-semibold">
                                <input
                                  type="checkbox"
                                  aria-label="Select all applicants"
                                  checked={
                                    selectedInterestedStudents.length > 0 &&
                                    selectedInterestedStudents.every((s) =>
                                      selectedApplicantIds.includes(s.id)
                                    )
                                  }
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedApplicantIds(
                                        selectedInterestedStudents.map(
                                          (s) => s.id
                                        )
                                      );
                                    } else {
                                      setSelectedApplicantIds([]);
                                    }
                                  }}
                                  className="rounded border-slate-300"
                                />
                              </th>
                              <th className="px-3 py-2.5 font-semibold">#</th>
                              <th className="px-3 py-2.5 font-semibold">
                                <div className="flex items-center gap-1.5">
                                  <span>Name &amp; Email</span>
                                  <select
                                    aria-label="Sort applicants by name"
                                    value={applicantNameSort}
                                    onChange={(e) =>
                                      setApplicantNameSort(
                                        e.target.value as
                                          | "none"
                                          | "asc"
                                          | "desc"
                                      )
                                    }
                                    className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                                  >
                                    <option value="none">Default</option>
                                    <option value="asc">A → Z</option>
                                    <option value="desc">Z → A</option>
                                  </select>
                                </div>
                              </th>
                              <th className="px-3 py-2.5 font-semibold">
                                Course / Year
                              </th>
                              <th className="px-3 py-2.5 font-semibold">
                                10th / 12th / Grad
                              </th>
                              <th className="px-3 py-2.5 font-semibold">
                                Past Sem &amp; Backlogs
                              </th>
                              <th className="px-3 py-2.5 font-semibold">
                                Special Achievements / Experience
                              </th>
                              <th className="px-3 py-2.5 font-semibold">CV</th>
                              <th className="px-3 py-2.5 font-semibold">
                                Special Docs
                              </th>
                              <th className="px-3 py-2.5 font-semibold">
                                Result (Notify Student)
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {selectedInterestedStudents.map((s, idx) => {
                              const currentPlacement = placements.find(
                                (p) =>
                                  p.student_email.toLowerCase() ===
                                    s.email.toLowerCase() &&
                                  p.company_name.toLowerCase() ===
                                    selectedCompany.name.toLowerCase()
                              );
                              const markResult = async (
                                status: StudentPlacementStatus
                              ) => {
                                const res = await fetch(
                                  "/api/admin/student-placements",
                                  {
                                    method: "POST",
                                    headers: {
                                      "Content-Type": "application/json",
                                    },
                                    body: JSON.stringify({
                                      student_email: s.email,
                                      student_name: s.full_name,
                                      company_id: selectedCompany.id,
                                      company_name: selectedCompany.name,
                                      package_ctc: selectedCompany.package_ctc,
                                      status,
                                    }),
                                  }
                                );
                                const data = await res.json();
                                if (res.ok && data.placement) {
                                  setPlacements((prev) => [
                                    data.placement,
                                    ...prev.filter(
                                      (x) => x.id !== data.placement.id
                                    ),
                                  ]);
                                  setBanner({
                                    type: "success",
                                    text: `Marked ${s.full_name} as ${status} for ${selectedCompany.name}${
                                      data.emailSent ? " (email sent)." : "."
                                    }`,
                                  });
                                }
                              };
                              return (
                                <tr key={s.id} className="hover:bg-slate-50/70">
                                  <td className="px-3 py-3">
                                    <input
                                      type="checkbox"
                                      aria-label={`Select ${s.full_name}`}
                                      checked={selectedApplicantIds.includes(
                                        s.id
                                      )}
                                      onChange={(e) => {
                                        setSelectedApplicantIds((prev) =>
                                          e.target.checked
                                            ? [...prev, s.id]
                                            : prev.filter((id) => id !== s.id)
                                        );
                                      }}
                                      className="rounded border-slate-300"
                                    />
                                  </td>
                                  <td className="px-3 py-3 text-slate-500">
                                    {idx + 1}
                                  </td>
                                  <td className="px-3 py-3">
                                    <div className="font-semibold text-slate-900">
                                      {s.full_name}
                                    </div>
                                    <div className="text-slate-500">{s.email}</div>
                                  </td>
                                  <td className="px-3 py-3">
                                    <div className="font-medium text-slate-800">
                                      {s.course} ({s.branch})
                                    </div>
                                    <div className="text-slate-500">
                                      Yr {s.current_year} / Sem{" "}
                                      {s.current_semester}
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 whitespace-nowrap">
                                    <div>
                                      10th:{" "}
                                      {formatBoardScore(
                                        s.tenth_percentage,
                                        s.tenth_score_type
                                      )}
                                    </div>
                                    <div>
                                      12th:{" "}
                                      {formatBoardScore(
                                        s.twelfth_percentage,
                                        s.twelfth_score_type
                                      )}
                                    </div>
                                    {(s.graduation_degree ||
                                      s.graduation_score !== null) && (
                                      <div className="text-blue-700">
                                        Grad
                                        {s.graduation_degree
                                          ? ` (${s.graduation_degree})`
                                          : ""}
                                        :{" "}
                                        {formatBoardScore(
                                          s.graduation_score,
                                          s.graduation_score_type
                                        )}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-3 py-3 max-w-[210px] text-slate-700">
                                    <div>
                                      {formatSemesterScores(
                                        s.semester_scores,
                                        s.score_type
                                      )}
                                    </div>
                                    {s.has_backlog && (
                                      <div className="mt-1 text-[11px] font-semibold text-rose-700">
                                        Backlog:{" "}
                                        {Array.isArray(s.backlogs) &&
                                        s.backlogs.length > 0
                                          ? s.backlogs
                                              .map(
                                                (b) =>
                                                  `S${b.semester} (${b.subject})`
                                              )
                                              .join(", ")
                                          : "Yes"}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-3 py-3 max-w-[200px] text-slate-600">
                                    {s.achievements_till_12th?.trim() || "—"}
                                  </td>
                                  <td className="px-3 py-3 whitespace-nowrap">
                                    {s.resume_path ? (
                                      <a
                                        href={`/api/resumes/${s.id}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#2f228c]/[0.08] px-2.5 py-1.5 font-semibold text-[#2f228c] hover:bg-[#2f228c]/15"
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                        View CV
                                      </a>
                                    ) : (
                                      <span className="text-slate-400">None</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-3">
                                    {(() => {
                                      const docs =
                                        responseByCompanyStudent.get(
                                          `${selectedCompany.id}:${s.id}`
                                        )?.special_documents ?? [];
                                      if (docs.length === 0) {
                                        return (
                                          <span className="text-slate-400">—</span>
                                        );
                                      }
                                      return (
                                        <div className="space-y-1">
                                          {docs.map((doc) => (
                                            <a
                                              key={`${doc.attachment_id}-${doc.file_url}`}
                                              href={doc.file_url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="flex items-center gap-1 font-semibold text-amber-800 hover:underline"
                                              title={`${doc.label}: ${doc.file_name}`}
                                            >
                                              <Paperclip className="h-3 w-3 shrink-0" />
                                              <span className="truncate max-w-[140px]">
                                                {doc.label}: {doc.file_name}
                                              </span>
                                            </a>
                                          ))}
                                        </div>
                                      );
                                    })()}
                                  </td>
                                  <td className="px-3 py-3 whitespace-nowrap">
                                    <select
                                      aria-label="Selection result"
                                      value={currentPlacement?.status ?? ""}
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          void markResult(
                                            e.target
                                              .value as StudentPlacementStatus
                                          );
                                        }
                                      }}
                                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                        currentPlacement?.status === "Not Selected"
                                          ? "border-rose-300 bg-rose-50 text-rose-700"
                                          : currentPlacement?.status === "Shortlisted"
                                          ? "border-amber-300 bg-amber-50 text-amber-800"
                                          : currentPlacement?.status === "Selected" ||
                                            currentPlacement?.status === "Offer Accepted"
                                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                          : "border-slate-300 bg-white text-slate-700"
                                      }`}
                                    >
                                      <option value="">Mark Result...</option>
                                      <option value="Selected">Selected</option>
                                      <option value="Not Selected">Not Selected</option>
                                      <option value="Shortlisted">Shortlisted</option>
                                      <option value="Offer Accepted">Offer Accepted</option>
                                    </select>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                  Select a company drive on the left or click{" "}
                  <strong>Post Company</strong> to create one.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ALL REGISTERED STUDENTS */}
        {activeTab === "students" && (
          <div className="space-y-6">
            <UnifiedStudentDirectory
              students={students}
              preRegisteredStudents={initialPreRegistered}
              companies={companies}
              responses={responses}
              placements={placements}
              adminProfiles={adminProfiles}
              canEditSelections={true}
              onPlacementsChange={setPlacements}
            />
          </div>
        )}
      </main>

      {/* POST / EDIT COMPANY MODAL */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingCompany
                    ? `Edit ${editingCompany.name}`
                    : "Post New Company Drive"}
                </h2>
                <p className="text-xs text-slate-500">
                  {editingCompany
                    ? "Updates take effect immediately on Student and Placement Officer dashboards."
                    : "Published immediately to Student dashboards & emailed to registered students."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPostModal(false);
                  setEditingCompany(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCompany} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g., Infosys / TCS / Razorpay"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Package (CTC) * (LPA added automatically)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={packageCtc}
                      onChange={(e) => setPackageCtc(e.target.value)}
                      placeholder="e.g., 8.5"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 pr-12 text-sm"
                    />
                    <span className="pointer-events-none absolute right-3 top-2.5 text-xs font-semibold text-slate-400">
                      LPA
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Job Role / Position(s) *
                    </label>
                    <button
                      type="button"
                      onClick={addRoleField}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2f228c]/25 bg-[#2f228c]/[0.06] px-2.5 py-1 text-xs font-semibold text-[#2f228c] hover:bg-[#2f228c]/10 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Role
                    </button>
                  </div>

                  <div className="space-y-2">
                    {companyRoles.map((roleVal, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          required={idx === 0}
                          value={roleVal}
                          onChange={(e) => updateRoleAt(idx, e.target.value)}
                          placeholder={
                            idx === 0
                              ? "e.g., Software Development Engineer"
                              : `Additional Role ${idx + 1} (e.g., Data Analyst)`
                          }
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                        />
                        {companyRoles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRoleAt(idx)}
                            aria-label={`Remove role ${idx + 1}`}
                            className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:border-[#d7201c]/30 hover:text-[#d7201c] cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Jaipur / Bengaluru / Hybrid"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Application Deadline *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Placement Drive Status
                  </label>
                  <select
                    value={driveStatus}
                    onChange={(e) =>
                      setDriveStatus(e.target.value as PlacementDriveStatus)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-900"
                  >
                    {PLACEMENT_DRIVE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Job Description &amp; Drive Notes *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key responsibilities, interview rounds, bond details, or skills required..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              {/* + Special Attachment */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Paperclip className="h-3.5 w-3.5 text-amber-600" />
                      Special Document Requests &amp; Attachments
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Specify special documents the company is asking students to upload (or share a reference/template file).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addSpecialAttachment}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Special Attachment
                  </button>
                </div>

                {specialAttachments.map((att, idx) => (
                  <div
                    key={att.id}
                    className="rounded-xl border border-amber-200 bg-white p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={att.label}
                        onChange={(e) => {
                          const label = e.target.value;
                          setSpecialAttachments((prev) =>
                            prev.map((a, i) => (i === idx ? { ...a, label } : a))
                          );
                        }}
                        placeholder="Title (e.g. Coding Test Link / Bond Details / JD PDF)"
                        className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <label className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                        {uploadingAttId === att.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>{att.file_name ? "Replace File" : "Attach File"}</span>
                        <input
                          type="file"
                          className="hidden"
                          disabled={uploadingAttId === att.id}
                          onChange={(e) => {
                            const f = e.target.files?.[0] ?? null;
                            void handleAttachmentUpload(att.id, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setSpecialAttachments((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={att.value}
                      onChange={(e) => {
                        const value = e.target.value;
                        setSpecialAttachments((prev) =>
                          prev.map((a, i) => (i === idx ? { ...a, value } : a))
                        );
                      }}
                      placeholder="Write what the company is specially asking for (details, links, instructions)..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    {att.file_name && (
                      <p className="text-[11px] font-semibold text-emerald-700">
                        Reference file attached: {att.file_name}
                      </p>
                    )}
                    <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={att.requires_student_upload !== false}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSpecialAttachments((prev) =>
                            prev.map((a, i) =>
                              i === idx
                                ? { ...a, requires_student_upload: checked }
                                : a
                            )
                          );
                        }}
                        className="rounded border-slate-300 text-[#2f228c]"
                      />
                      Require students to upload this document before applying
                    </label>
                  </div>
                ))}
              </div>

              {/* Optional Eligibility Criteria */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <p className="text-xs font-bold text-slate-700">
                  Optional Eligibility Filters (leave blank for open to all)
                </p>

                <div>
                  <span className="block text-[11px] font-medium text-slate-600 mb-1.5">
                    Allowed Courses (none selected = all courses allowed)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {COURSES.map((c) => {
                      const active = allowedCourses.includes(c.name);
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => toggleCourseSelection(c.name)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? "border-[#2f228c] bg-[#2f228c] text-[#fdfeff]"
                              : "border-slate-300 bg-[#fdfeff] text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Min 10th (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={minTenth}
                      onChange={(e) => setMinTenth(e.target.value)}
                      placeholder="e.g., 60"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Min 12th (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={minTwelfth}
                      onChange={(e) => setMinTwelfth(e.target.value)}
                      placeholder="e.g., 60"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Min Sem CGPA (0-10)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      value={minSemCgpa}
                      onChange={(e) => setMinSemCgpa(e.target.value)}
                      placeholder="e.g., 7.0"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 items-end pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Min Graduation % (Masters only)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={minGraduation}
                      onChange={(e) => setMinGraduation(e.target.value)}
                      placeholder="e.g., 60 (optional)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noActiveBacklogs}
                      onChange={(e) => setNoActiveBacklogs(e.target.checked)}
                      className="rounded border-slate-300 text-[#2f228c]"
                    />
                    Zero Active Backlogs Required
                  </label>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>
                  {editingCompany
                    ? "Send update notification email to all "
                    : "Send automated announcement email to all "}
                  <strong>{students.length}</strong> registered student(s) via
                  Resend
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowPostModal(false);
                    setEditingCompany(null);
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={postingCompany}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2f228c] px-5 py-2 text-sm font-semibold text-[#fdfeff] hover:bg-[#23186d] disabled:opacity-60 cursor-pointer"
                >
                  {postingCompany && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {postingCompany
                    ? editingCompany
                      ? "Saving..."
                      : "Publishing..."
                    : editingCompany
                    ? "Save Changes"
                    : "Publish Company"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
