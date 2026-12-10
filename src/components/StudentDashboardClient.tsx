"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  Paperclip,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { AppHeader } from "./AppHeader";
import { SignOutButton } from "./SignOutButton";
import { CompanySortSelect } from "./CompanySortSelect";
import { sortCompanies, type CompanySortOption } from "@/lib/companySort";
import {
  parseCompanyRoles,
  resolveCompanyDriveStatus,
} from "@/lib/companyValidation";
import {
  BOARD_SCORE_OPTIONS,
  BRANCH_SUGGESTIONS,
  COURSES,
  getCourseConfig,
  MASTERS_COURSES,
} from "@/lib/constants";
import { formatDateOnly, formatDateTime } from "@/lib/dateFormat";
import {
  calculateAverageScore,
  checkStudentEligibility,
} from "@/lib/eligibility";
import type {
  BacklogEntry,
  BoardScoreType,
  Company,
  CompanyResponse,
  PreRegisteredStudent,
  ResponseStatus,
  ScoreType,
  SemesterScore,
  StudentPlacement,
  StudentProfile,
  StudentSpecialDocument,
} from "@/lib/types";

interface StudentDashboardClientProps {
  initialStudent: StudentProfile;
  companies: Company[];
  initialResponses: CompanyResponse[];
  preRegistered?: PreRegisteredStudent | null;
  placements?: StudentPlacement[];
}

export function StudentDashboardClient({
  initialStudent,
  companies,
  initialResponses,
  preRegistered = null,
  placements = [],
}: StudentDashboardClientProps) {
  const [student, setStudent] = useState<StudentProfile>(initialStudent);
  const [responses, setResponses] =
    useState<CompanyResponse[]>(initialResponses);
  const [activeTab, setActiveTab] = useState<"drives" | "profile">(
    initialStudent.profile_completed ? "drives" : "profile"
  );

  // Profile form state
  const [fullName, setFullName] = useState(
    initialStudent.full_name || preRegistered?.full_name || ""
  );
  const [course, setCourse] = useState(
    initialStudent.course || preRegistered?.course || "B.Tech"
  );
  const [branch, setBranch] = useState(
    initialStudent.branch || preRegistered?.branch || ""
  );
  const [currentYear, setCurrentYear] = useState(
    initialStudent.current_year || preRegistered?.current_year || 1
  );
  const [currentSemester, setCurrentSemester] = useState(
    initialStudent.current_semester || preRegistered?.current_semester || 1
  );
  const [scoreType, setScoreType] = useState<ScoreType>(
    initialStudent.score_type || "CGPA"
  );
  const [semScoreMap, setSemScoreMap] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    if (Array.isArray(initialStudent.semester_scores)) {
      for (const item of initialStudent.semester_scores) {
        map[item.semester] = String(item.score);
      }
    }
    return map;
  });
  const [tenthPercentage, setTenthPercentage] = useState(
    initialStudent.tenth_percentage ? String(initialStudent.tenth_percentage) : ""
  );
  const [tenthScoreType, setTenthScoreType] = useState<BoardScoreType>(
    initialStudent.tenth_score_type || "PERCENTAGE"
  );
  const [twelfthPercentage, setTwelfthPercentage] = useState(
    initialStudent.twelfth_percentage
      ? String(initialStudent.twelfth_percentage)
      : ""
  );
  const [twelfthScoreType, setTwelfthScoreType] = useState<BoardScoreType>(
    initialStudent.twelfth_score_type || "PERCENTAGE"
  );
  const [hasBacklog, setHasBacklog] = useState<boolean>(
    Boolean(initialStudent.has_backlog)
  );
  const [backlogs, setBacklogs] = useState<BacklogEntry[]>(
    Array.isArray(initialStudent.backlogs) && initialStudent.backlogs.length > 0
      ? initialStudent.backlogs
      : [{ semester: 1, subject: "" }]
  );
  const [graduationDegree, setGraduationDegree] = useState(
    initialStudent.graduation_degree || ""
  );
  const [graduationScore, setGraduationScore] = useState(
    initialStudent.graduation_score !== null &&
      initialStudent.graduation_score !== undefined
      ? String(initialStudent.graduation_score)
      : ""
  );
  const [graduationScoreType, setGraduationScoreType] =
    useState<BoardScoreType>(
      initialStudent.graduation_score_type || "PERCENTAGE"
    );
  const [achievements, setAchievements] = useState(
    initialStudent.achievements_till_12th || ""
  );
  const [internships, setInternships] = useState(
    initialStudent.internships || ""
  );
  const [projects, setProjects] = useState(initialStudent.projects || "");
  const [activeCompanyModal, setActiveCompanyModal] = useState<Company | null>(
    null
  );
  const [confirmApplyCompany, setConfirmApplyCompany] =
    useState<Company | null>(null);
  const [confirmWithdrawCompany, setConfirmWithdrawCompany] =
    useState<Company | null>(null);
  const [pendingDocsByCompany, setPendingDocsByCompany] = useState<
    Record<string, Record<string, StudentSpecialDocument>>
  >({});
  const [uploadingDocKey, setUploadingDocKey] = useState<string | null>(null);
  const [modalDocNotice, setModalDocNotice] = useState<string | null>(null);

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [driveFilter, setDriveFilter] = useState<
    "all" | "open" | "eligible" | "interested"
  >("all");
  const [sortBy, setSortBy] = useState<CompanySortOption>("posted_desc");
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  const courseConfig = getCourseConfig(course);
  const pastSemesterNumbers = useMemo(
    () =>
      Array.from({ length: Math.max(0, currentSemester - 1) }, (_, i) => i + 1),
    [currentSemester]
  );

  const liveAverage = useMemo(() => {
    const list: SemesterScore[] = pastSemesterNumbers
      .map((sem) => ({
        semester: sem,
        score: Number(semScoreMap[sem]),
      }))
      .filter((s) => Number.isFinite(s.score) && semScoreMap[s.semester] !== "");

    if (list.length === 0) return null;
    return calculateAverageScore(list, scoreType).average;
  }, [pastSemesterNumbers, semScoreMap, scoreType]);

  const responseByCompany = useMemo(() => {
    const map = new Map<string, ResponseStatus>();
    for (const r of responses) {
      map.set(r.company_id, r.status);
    }
    return map;
  }, [responses]);

  const uploadedDocsByCompany = useMemo(() => {
    const map = new Map<string, Record<string, StudentSpecialDocument>>();
    for (const r of responses) {
      if (Array.isArray(r.special_documents) && r.special_documents.length > 0) {
        const rec: Record<string, StudentSpecialDocument> = {};
        for (const d of r.special_documents) {
          if (d.attachment_id) rec[d.attachment_id] = d;
        }
        map.set(r.company_id, rec);
      }
    }
    for (const [compId, docsRec] of Object.entries(pendingDocsByCompany)) {
      map.set(compId, { ...(map.get(compId) ?? {}), ...docsRec });
    }
    return map;
  }, [responses, pendingDocsByCompany]);

  function getMissingRequiredDocs(company: Company) {
    const required = Array.isArray(company.special_attachments)
      ? company.special_attachments.filter(
          (a) => a.requires_student_upload !== false
        )
      : [];
    const uploaded = uploadedDocsByCompany.get(company.id) ?? {};
    return required.filter((req) => !uploaded[req.id]);
  }

  function handleApplyTrigger(company: Company) {
    const missing = getMissingRequiredDocs(company);
    if (missing.length > 0) {
      setActiveCompanyModal(company);
      setModalDocNotice(
        `Please upload the requested special document(s) before applying: ${missing
          .map((m) => m.label || "Special Document")
          .join(", ")}`
      );
      return;
    }
    setModalDocNotice(null);
    setConfirmApplyCompany(company);
  }

  async function handleSpecialDocUpload(
    companyId: string,
    attachmentId: string,
    label: string,
    file: File | null
  ) {
    if (!file) return;
    const key = `${companyId}:${attachmentId}`;
    setUploadingDocKey(key);
    setModalDocNotice(null);
    setDriveError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("company_id", companyId);
      formData.append("attachment_id", attachmentId);
      formData.append("label", label || "Special Document");

      const res = await fetch("/api/student/attachments", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();

      if (!res.ok) {
        setModalDocNotice(json.error || "Failed to upload special document.");
      } else {
        setPendingDocsByCompany((prev) => ({
          ...prev,
          [companyId]: {
            ...(prev[companyId] ?? {}),
            [attachmentId]: json.document,
          },
        }));
        if (json.response) {
          setResponses((prev) => {
            const filtered = prev.filter((r) => r.company_id !== companyId);
            return [...filtered, json.response];
          });
        }
      }
    } catch {
      setModalDocNotice("Network error while uploading special document.");
    } finally {
      setUploadingDocKey(null);
    }
  }

  function handleCourseChange(nextCourse: string) {
    setCourse(nextCourse);
    const cfg = getCourseConfig(nextCourse);
    const clampedYear = Math.min(currentYear, cfg.maxYears);
    const clampedSem = Math.min(currentSemester, cfg.maxSemesters);
    setCurrentYear(clampedYear);
    setCurrentSemester(clampedSem);
  }

  function handleYearChange(nextYear: number) {
    setCurrentYear(nextYear);
    const minSem = (nextYear - 1) * 2 + 1;
    const maxSem = Math.min(nextYear * 2, courseConfig.maxSemesters);
    if (currentSemester < minSem || currentSemester > maxSem) {
      setCurrentSemester(minSem);
    }
  }

  function handleSemesterChange(nextSem: number) {
    setCurrentSemester(nextSem);
    const inferredYear = Math.min(
      Math.ceil(nextSem / 2),
      courseConfig.maxYears
    );
    setCurrentYear(inferredYear);
  }

  async function handleResumeUpload(file: File | null) {
    if (!file) return;
    setUploadingResume(true);
    setProfileFeedback(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/student/resume", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();

      if (!res.ok) {
        setProfileFeedback({
          type: "error",
          text: json.error || "Failed to upload CV.",
        });
      } else {
        setStudent(json.student);
        setProfileFeedback({
          type: "success",
          text: `CV "${file.name}" uploaded successfully.`,
        });
      }
    } catch {
      setProfileFeedback({
        type: "error",
        text: "Network error while uploading CV.",
      });
    } finally {
      setUploadingResume(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);

    try {
      const semesterScores: SemesterScore[] = pastSemesterNumbers.map((sem) => ({
        semester: sem,
        score: Number(semScoreMap[sem]),
      }));

      const res = await fetch("/api/student/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          course,
          branch,
          current_year: currentYear,
          current_semester: currentSemester,
          score_type: scoreType,
          semester_scores: semesterScores,
          tenth_percentage: Number(tenthPercentage),
          tenth_score_type: tenthScoreType,
          twelfth_percentage: Number(twelfthPercentage),
          twelfth_score_type: twelfthScoreType,
          has_backlog: hasBacklog,
          backlogs: hasBacklog ? backlogs : [],
          graduation_degree: graduationDegree,
          graduation_score: MASTERS_COURSES.has(course)
            ? Number(graduationScore)
            : null,
          graduation_score_type: graduationScoreType,
          achievements_till_12th: achievements,
          internships,
          projects,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setProfileFeedback({
          type: "error",
          text: json.error || "Could not save profile.",
        });
      } else {
        setStudent(json.student);
        setProfileFeedback({
          type: "success",
          text: json.student.profile_completed
            ? "Academic profile saved! You can now apply to placement drives."
            : "Academic details saved! Please upload your PDF CV below to complete your profile.",
        });
      }
    } catch {
      setProfileFeedback({
        type: "error",
        text: "Network error while saving profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleRespond(companyId: string, status: ResponseStatus) {
    setRespondingId(companyId);
    setDriveError(null);

    try {
      const docsMap = uploadedDocsByCompany.get(companyId) ?? {};
      const res = await fetch("/api/student/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_id: companyId,
          status,
          special_documents: Object.values(docsMap),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setDriveError(json.error || "Failed to update response.");
      } else {
        setResponses((prev) => {
          const filtered = prev.filter((r) => r.company_id !== companyId);
          return [...filtered, json.response];
        });
      }
    } catch {
      setDriveError("Network error while saving your response.");
    } finally {
      setRespondingId(null);
    }
  }

  async function handleWithdraw(companyId: string) {
    setRespondingId(companyId);
    setDriveError(null);
    setModalDocNotice(null);

    try {
      const res = await fetch(
        `/api/student/responses?company_id=${encodeURIComponent(companyId)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        setDriveError(json.error || "Failed to withdraw application.");
      } else {
        setResponses((prev) => prev.filter((r) => r.company_id !== companyId));
      }
    } catch {
      setDriveError("Network error while withdrawing application.");
    } finally {
      setRespondingId(null);
    }
  }

  const filteredCompanies = useMemo(() => {
    const filtered = companies.filter((company) => {
      const driveStatus = resolveCompanyDriveStatus(company);
      const isOpen = driveStatus === "Registration Open";
      const eligibility = checkStudentEligibility(student, company);
      const myStatus = responseByCompany.get(company.id);

      if (driveFilter === "open") return isOpen;
      if (driveFilter === "eligible") return eligibility.eligible;
      if (driveFilter === "interested") return myStatus === "interested";
      return true;
    });
    return sortCompanies(filtered, sortBy);
  }, [companies, driveFilter, sortBy, student, responseByCompany]);

  return (
    <div className="min-h-screen bg-[#fdfeff]">
      {/* Header */}
      <AppHeader
        href="/student"
        subtitle="Student Portal"
        rightContent={
          <>
            <div className="hidden lg:flex flex-col items-end">
              <span className="text-sm font-semibold text-slate-900">
                {student.full_name || "Student"}
              </span>
              <span className="text-xs text-slate-500">{student.email}</span>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                student.profile_completed
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {student.profile_completed ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Profile Complete</span>
                  <span className="sm:hidden">Complete</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Profile Incomplete</span>
                  <span className="sm:hidden">Incomplete</span>
                </>
              )}
            </span>

            <SignOutButton />
          </>
        }
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Onboarding Warning Banner */}
        {!student.profile_completed && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">
                  Complete your Academic Profile &amp; Upload CV
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  {!student.resume_path
                    ? "Fill in your academic details and upload your PDF resume so Placement Officers can view your profile and you can apply to companies."
                    : "Save your academic details below to unlock company applications."}
                </p>
              </div>
            </div>
            {activeTab !== "profile" && (
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className="shrink-0 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
              >
                Complete Profile
              </button>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mb-6 flex items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("drives")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "drives"
                ? "border-[#2f228c] text-[#2f228c]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Briefcase className="h-4 w-4" />
            Company Drives
            <span className="rounded-full bg-[#2f228c]/10 px-2 py-0.5 text-xs text-[#2f228c]">
              {companies.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "profile"
                ? "border-[#2f228c] text-[#2f228c]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            My Academic Profile &amp; CV
          </button>
        </div>

        {/* TAB 1: COMPANY DRIVES */}
        {activeTab === "drives" && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Campus Placement Drives
                </h1>
                <p className="text-sm text-slate-600">
                  Click any company card to view full details filled by the Placement Officer and apply before the deadline.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "open", label: "Open" },
                      { id: "eligible", label: "Eligible" },
                      { id: "interested", label: "Applied" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDriveFilter(tab.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        driveFilter === tab.id
                          ? "bg-[#2f228c] text-[#fdfeff]"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <CompanySortSelect value={sortBy} onChange={setSortBy} />
              </div>
            </div>

            {placements.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Award className="h-4 w-4 text-[#2f228c]" />
                  Placement Result Notifications ({placements.length})
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {placements.map((p) => {
                    const isNeg = p.status === "Not Selected";
                    const isShort = p.status === "Shortlisted";
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-3.5 text-xs ${
                          isNeg
                            ? "border-rose-200 bg-rose-50/70 text-rose-900"
                            : isShort
                            ? "border-amber-200 bg-amber-50/70 text-amber-900"
                            : "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm">{p.company_name}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              isNeg
                                ? "bg-rose-100 text-rose-800"
                                : isShort
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-3 text-[11px] opacity-85">
                          {p.package_ctc && <span>Package: {p.package_ctc}</span>}
                          <span>Updated: {formatDateTime(p.updated_at)}</span>
                        </div>
                        {p.remarks && (
                          <p className="mt-1 text-[11px] opacity-90">
                            Remarks: {p.remarks}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {driveError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{driveError}</span>
              </div>
            )}

            {filteredCompanies.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Building2 className="mx-auto h-10 w-10 text-slate-400" />
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  No placement drives found
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {companies.length === 0
                    ? "No companies have been posted by the Placement Cell yet. You will receive an email automatically when a new drive is listed."
                    : "Try switching your filter above to see other drives."}
                </p>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {filteredCompanies.map((company) => {
                  const driveStatus = resolveCompanyDriveStatus(company);
                  const isOpen = driveStatus === "Registration Open";
                  const eligibility = checkStudentEligibility(student, company);
                  const myStatus = responseByCompany.get(company.id);
                  const isApplied = myStatus === "interested";
                  const isBusy = respondingId === company.id;

                  return (
                    <div
                      key={company.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveCompanyModal(company)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveCompanyModal(company);
                        }
                      }}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#2f228c]/40 hover:shadow-md cursor-pointer text-left"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-lg font-bold text-slate-900">
                                {company.name}
                              </h2>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  driveStatus === "Registration Open"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : driveStatus === "Drive in Process"
                                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                                    : driveStatus === "Drive on Hold"
                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                    : driveStatus === "Drive Cancelled"
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : "bg-slate-100 text-slate-600 border border-slate-200"
                                }`}
                              >
                                {driveStatus}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {parseCompanyRoles(company.role).map((r) => (
                                <span
                                  key={r}
                                  className="inline-block rounded-md bg-[#2f228c]/[0.08] px-2 py-0.5 text-xs font-semibold text-[#2f228c]"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#2f228c]/[0.05] px-3 py-1.5 text-right border border-[#2f228c]/15">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#d7201c]">
                              Package
                            </span>
                            <span className="text-sm font-bold text-[#18162b]">
                              {company.package_ctc}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {company.location}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                            {company.description.includes("[DRIVE_DATE_TBD]")
                              ? "Drive Date: To Be Decided"
                              : `Deadline: ${formatDateTime(company.deadline)}`}
                          </span>
                          <span className="text-slate-500">
                            Posted: {formatDateOnly(company.created_at)}
                          </span>
                        </div>

                        <p className="mt-3 text-sm leading-relaxed text-slate-600 whitespace-pre-line">
                          {company.description.replace("[DRIVE_DATE_TBD] | ", "").replace("[DRIVE_DATE_TBD]", "")}
                        </p>

                        {/* Eligibility Criteria Pills */}
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                            Courses:{" "}
                            {company.allowed_courses?.length
                              ? company.allowed_courses.join(", ")
                              : "All"}
                          </span>
                          {company.min_tenth_percentage !== null && (
                            <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                              Min 10th: {company.min_tenth_percentage}%
                            </span>
                          )}
                          {company.min_twelfth_percentage !== null && (
                            <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                              Min 12th: {company.min_twelfth_percentage}%
                            </span>
                          )}
                          {company.min_sem_cgpa !== null && (
                            <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                              Min Sem: {company.min_sem_cgpa} CGPA
                            </span>
                          )}
                          {company.no_active_backlogs && (
                            <span className="rounded-md bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700">
                              No Active Backlogs
                            </span>
                          )}
                          {company.min_graduation_percentage !== null &&
                            company.min_graduation_percentage !== undefined && (
                              <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                                Min Grad: {company.min_graduation_percentage}%
                              </span>
                            )}
                        </div>

                        {/* Eligibility Feedback */}
                        {!eligibility.eligible && (
                          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-700">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <XCircle className="h-4 w-4 shrink-0" />
                              Not Eligible
                            </div>
                            <ul className="mt-1 list-disc pl-5 space-y-0.5">
                              {eligibility.reasons.map((reason, idx) => (
                                <li key={idx}>{reason}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="mt-5 border-t border-slate-100 pt-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            {Array.isArray(company.special_attachments) &&
                              company.special_attachments.length > 0 && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold mr-2 ${
                                    getMissingRequiredDocs(company).length === 0
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-800"
                                  }`}
                                >
                                  <Paperclip className="h-3 w-3" />
                                  {company.special_attachments.length} Special Doc(s)
                                  {getMissingRequiredDocs(company).length === 0
                                    ? " ✓"
                                    : " Required"}
                                </span>
                              )}
                            <span className="text-[#2f228c] font-semibold">
                              Click card for full details
                            </span>
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={
                                isBusy ||
                                isApplied ||
                                !isOpen ||
                                !eligibility.eligible
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                handleApplyTrigger(company);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                                isApplied
                                  ? "bg-emerald-600 text-white shadow-sm"
                                  : "bg-[#2f228c] text-[#fdfeff] hover:bg-[#23186d] disabled:opacity-50"
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : isApplied ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : null}
                              {isApplied ? "Applied" : "Apply"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: ACADEMIC PROFILE & CV */}
        {activeTab === "profile" && (
          <section className="mx-auto max-w-3xl space-y-6">
            {profileFeedback && (
              <div
                className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
                  profileFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {profileFeedback.type === "success" ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                ) : (
                  <AlertCircle className="h-5 w-5 shrink-0 text-red-500 mt-0.5" />
                )}
                <span>{profileFeedback.text}</span>
              </div>
            )}

            {preRegistered && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                      <UserCheck className="h-4 w-4" />
                      Final Year Record Matched &amp; Auto-Filled
                    </p>
                    <h2 className="mt-1 text-base font-bold text-slate-900">
                      {preRegistered.full_name} ({preRegistered.program})
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {student.resume_path
                        ? "Your university details and CV are on file. You can update academic scores below anytime."
                        : "Your details were auto-filled from the Registered Student List. Please upload your CV / Resume (PDF) below to complete registration."}
                    </p>
                  </div>
                  {preRegistered.batch && (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                      Batch {preRegistered.batch}
                    </span>
                  )}
                </div>
                <div className="mt-3 grid gap-2 border-t border-emerald-200/70 pt-3 text-xs text-slate-700 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <span className="font-semibold text-slate-500">Enrolment No.: </span>
                    {preRegistered.enrolment_no || "—"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">College Mail: </span>
                    {preRegistered.email}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Personal Mail: </span>
                    {preRegistered.personal_email || "—"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Contact: </span>
                    {preRegistered.contact_personal || "—"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Coordinator: </span>
                    {preRegistered.coordinator || "—"}
                  </div>
                </div>
              </div>
            )}

            {/* CV Upload Card */}
            <div
              className={`rounded-2xl border p-6 shadow-sm ${
                preRegistered && !student.resume_path
                  ? "border-blue-400 bg-blue-50/40 ring-2 ring-blue-100"
                  : "border-slate-200 bg-[#fdfeff]"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#18162b]">
                    <FileText className="h-5 w-5 text-[#2f228c]" />
                    CV / Resume (PDF only, max 5 MB)
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {student.resume_path
                      ? `Uploaded: ${student.resume_filename || "resume.pdf"}`
                      : "Required to complete your profile and appear in Placement Officer shortlists."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {student.resume_path && (
                    <a
                      href={`/api/resumes/${student.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#fdfeff] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      View Current CV
                    </a>
                  )}

                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#2f228c] px-3.5 py-2 text-xs font-semibold text-[#fdfeff] hover:bg-[#23186d] cursor-pointer">
                    {uploadingResume ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {uploadingResume
                        ? "Uploading..."
                        : student.resume_path
                        ? "Replace PDF"
                        : "Upload PDF"}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      disabled={uploadingResume}
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        void handleResumeUpload(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Academic Details Form */}
            <form
              onSubmit={handleSaveProfile}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Academic &amp; Personal Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  You can update these details anytime. Changes reflect
                  immediately on the Placement Officer dashboard.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    University Email
                  </label>
                  <input
                    type="email"
                    disabled
                    value={student.email}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Course *
                  </label>
                  <select
                    value={course}
                    onChange={(e) => handleCourseChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {COURSES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Branch / Specialization *
                  </label>
                  <input
                    type="text"
                    required
                    list="branch-suggestions"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="e.g., CSE, ECE, IT, Finance"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <datalist id="branch-suggestions">
                    {BRANCH_SUGGESTIONS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Current Year *
                  </label>
                  <select
                    value={currentYear}
                    onChange={(e) => handleYearChange(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {Array.from(
                      { length: courseConfig.maxYears },
                      (_, i) => i + 1
                    ).map((yr) => (
                      <option key={yr} value={yr}>
                        Year {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Current Semester *
                  </label>
                  <select
                    value={currentSemester}
                    onChange={(e) =>
                      handleSemesterChange(Number(e.target.value))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {Array.from(
                      { length: courseConfig.maxSemesters },
                      (_, i) => i + 1
                    ).map((sem) => (
                      <option key={sem} value={sem}>
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic Past Semester Scores */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Past Semester Scores ({pastSemesterNumbers.length}{" "}
                      {pastSemesterNumbers.length === 1
                        ? "semester"
                        : "semesters"}
                      )
                    </h3>
                    <p className="text-xs text-slate-500">
                      {pastSemesterNumbers.length > 0
                        ? `Enter your scores for Semesters 1 to ${currentSemester - 1} respectively.`
                        : "You selected Semester 1 — no past semester scores needed yet."}
                    </p>
                  </div>

                  <div className="inline-flex rounded-lg border border-slate-300 bg-[#fdfeff] p-0.5">
                    {(["CGPA", "PERCENTAGE"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setScoreType(type)}
                        className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          scoreType === type
                            ? "bg-[#2f228c] text-[#fdfeff]"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {type === "CGPA" ? "CGPA (0-10)" : "Percentage (%)"}
                      </button>
                    ))}
                  </div>
                </div>

                {pastSemesterNumbers.length > 0 && (
                  <>
                    <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
                      {pastSemesterNumbers.map((sem) => (
                        <div key={sem}>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Semester {sem} *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={scoreType === "CGPA" ? "10" : "100"}
                            required
                            value={semScoreMap[sem] ?? ""}
                            onChange={(e) =>
                              setSemScoreMap((prev) => ({
                                ...prev,
                                [sem]: e.target.value,
                              }))
                            }
                            placeholder={scoreType === "CGPA" ? "e.g. 8.4" : "e.g. 82.5"}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                          />
                        </div>
                      ))}
                    </div>

                    {liveAverage !== null && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#2f228c]">
                        <Sparkles className="h-4 w-4 text-[#d7201c]" />
                        Calculated Average: {liveAverage}{" "}
                        {scoreType === "CGPA" ? "CGPA" : "%"}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* 10th & 12th Scores (Percentage, CGPA / 9.5, CGPA / 10) */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Class 10th Marks *
                    </label>
                    <select
                      value={tenthScoreType}
                      onChange={(e) =>
                        setTenthScoreType(e.target.value as BoardScoreType)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                    >
                      {BOARD_SCORE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={
                      BOARD_SCORE_OPTIONS.find((o) => o.value === tenthScoreType)
                        ?.max ?? 100
                    }
                    required
                    value={tenthPercentage}
                    onChange={(e) => setTenthPercentage(e.target.value)}
                    placeholder={
                      tenthScoreType === "PERCENTAGE"
                        ? "e.g., 91.4"
                        : tenthScoreType === "CGPA_9_5"
                        ? "e.g., 8.8 (max 9.5)"
                        : "e.g., 9.2 (max 10)"
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Class 12th Marks *
                    </label>
                    <select
                      value={twelfthScoreType}
                      onChange={(e) =>
                        setTwelfthScoreType(e.target.value as BoardScoreType)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                    >
                      {BOARD_SCORE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={
                      BOARD_SCORE_OPTIONS.find(
                        (o) => o.value === twelfthScoreType
                      )?.max ?? 100
                    }
                    required
                    value={twelfthPercentage}
                    onChange={(e) => setTwelfthPercentage(e.target.value)}
                    placeholder={
                      twelfthScoreType === "PERCENTAGE"
                        ? "e.g., 88.6"
                        : twelfthScoreType === "CGPA_9_5"
                        ? "e.g., 8.4 (max 9.5)"
                        : "e.g., 8.9 (max 10)"
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              {/* Graduation Details (Masters Students Only) */}
              {MASTERS_COURSES.has(course) && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/30 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Graduation Details (Required for Masters: {course})
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Graduation Degree / Stream
                      </label>
                      <input
                        type="text"
                        value={graduationDegree}
                        onChange={(e) => setGraduationDegree(e.target.value)}
                        placeholder="e.g., BCA, B.Tech CSE, B.Sc CS"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="block text-xs font-semibold text-slate-700">
                          Graduation Score *
                        </label>
                        <select
                          value={graduationScoreType}
                          onChange={(e) =>
                            setGraduationScoreType(
                              e.target.value as BoardScoreType
                            )
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs"
                        >
                          {BOARD_SCORE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={
                          BOARD_SCORE_OPTIONS.find(
                            (o) => o.value === graduationScoreType
                          )?.max ?? 100
                        }
                        required
                        value={graduationScore}
                        onChange={(e) => setGraduationScore(e.target.value)}
                        placeholder="e.g., 78.5 or 8.2"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Backlogs (Yes / No + Semester & Subject) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Active / Past Backlogs
                    </h3>
                    <p className="text-xs text-slate-500">
                      Do you have any backlog in any semester?
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setHasBacklog(false)}
                      className={`rounded-md px-3.5 py-1 text-xs font-semibold cursor-pointer ${
                        !hasBacklog
                          ? "bg-emerald-600 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHasBacklog(true);
                        if (backlogs.length === 0) {
                          setBacklogs([{ semester: 1, subject: "" }]);
                        }
                      }}
                      className={`rounded-md px-3.5 py-1 text-xs font-semibold cursor-pointer ${
                        hasBacklog
                          ? "bg-rose-600 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Yes
                    </button>
                  </div>
                </div>

                {hasBacklog && (
                  <div className="space-y-2 pt-1">
                    {backlogs.map((b, idx) => (
                      <div key={idx} className="flex flex-wrap items-center gap-2">
                        <select
                          value={b.semester}
                          onChange={(e) => {
                            const sem = Number(e.target.value);
                            setBacklogs((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, semester: sem } : item
                              )
                            );
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                        >
                          {Array.from(
                            { length: courseConfig.maxSemesters },
                            (_, i) => i + 1
                          ).map((sem) => (
                            <option key={sem} value={sem}>
                              Semester {sem}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={b.subject}
                          onChange={(e) => {
                            const subject = e.target.value;
                            setBacklogs((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, subject } : item
                              )
                            );
                          }}
                          placeholder="Enter subject name (e.g., Data Structures)"
                          className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        />
                        {backlogs.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setBacklogs((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setBacklogs((prev) => [
                          ...prev,
                          { semester: 1, subject: "" },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Another Backlog
                    </button>
                  </div>
                )}
              </div>

              {/* Special Achievements, Internships & Projects */}
              <div className="space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                    <Award className="h-4 w-4 text-amber-500" />
                    Special Achievements
                  </label>
                  <textarea
                    rows={2}
                    value={achievements}
                    onChange={(e) => setAchievements(e.target.value)}
                    placeholder="Optional — list hackathons, awards, scholarships, certifications, coding ranks, etc."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                      <Briefcase className="h-4 w-4 text-[#2f228c]" />
                      Internships
                    </label>
                    <textarea
                      rows={3}
                      value={internships}
                      onChange={(e) => setInternships(e.target.value)}
                      placeholder="Optional — list company name, role, duration, and key work."
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                      <Sparkles className="h-4 w-4 text-[#d7201c]" />
                      Projects
                    </label>
                    <textarea
                      rows={3}
                      value={projects}
                      onChange={(e) => setProjects(e.target.value)}
                      placeholder="Optional — list key academic or personal projects and tech stack."
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2f228c] px-5 py-2.5 text-sm font-semibold text-[#fdfeff] shadow-sm hover:bg-[#23186d] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {savingProfile ? "Saving..." : "Save Academic Profile"}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      {/* Clickable Company Details Modal */}
      {activeCompanyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            setActiveCompanyModal(null);
            setModalDocNotice(null);
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">
                    {activeCompanyModal.name}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {resolveCompanyDriveStatus(activeCompanyModal)}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {parseCompanyRoles(activeCompanyModal.role).map((r) => (
                    <span
                      key={r}
                      className="inline-block rounded-md bg-[#2f228c]/[0.08] px-2.5 py-0.5 text-xs font-semibold text-[#2f228c]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveCompanyModal(null);
                  setModalDocNotice(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-500">Package: </span>
                <span className="font-bold text-slate-900">
                  {activeCompanyModal.package_ctc}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Location: </span>
                <span className="text-slate-800">{activeCompanyModal.location}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Deadline / Drive Date: </span>
                <span className="text-slate-800">
                  {activeCompanyModal.description.includes("[DRIVE_DATE_TBD]")
                    ? "To Be Decided"
                    : formatDateTime(activeCompanyModal.deadline)}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Posted On: </span>
                <span className="text-slate-800">
                  {formatDateOnly(activeCompanyModal.created_at)}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="font-semibold text-slate-500">Eligibility Criteria: </span>
                <span className="text-slate-800">
                  Courses:{" "}
                  {activeCompanyModal.allowed_courses?.length
                    ? activeCompanyModal.allowed_courses.join(", ")
                    : "All"}
                  {activeCompanyModal.min_tenth_percentage !== null
                    ? ` | Min 10th: ${activeCompanyModal.min_tenth_percentage}%`
                    : ""}
                  {activeCompanyModal.min_twelfth_percentage !== null
                    ? ` | Min 12th: ${activeCompanyModal.min_twelfth_percentage}%`
                    : ""}
                  {activeCompanyModal.min_sem_cgpa !== null
                    ? ` | Min Sem CGPA: ${activeCompanyModal.min_sem_cgpa}`
                    : ""}
                  {activeCompanyModal.no_active_backlogs
                    ? " | No Active Backlogs"
                    : ""}
                  {activeCompanyModal.min_graduation_percentage !== null &&
                  activeCompanyModal.min_graduation_percentage !== undefined
                    ? ` | Min Grad: ${activeCompanyModal.min_graduation_percentage}%`
                    : ""}
                </span>
              </div>
            </div>

            <div>
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Full Drive Description
              </h3>
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {activeCompanyModal.description
                  .replace("[DRIVE_DATE_TBD] | ", "")
                  .replace("[DRIVE_DATE_TBD]", "")}
              </p>
            </div>

            {Array.isArray(activeCompanyModal.special_attachments) &&
              activeCompanyModal.special_attachments.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700">
                    <Paperclip className="h-3.5 w-3.5" />
                    Special Documents &amp; Company Requirements
                  </h3>
                  {modalDocNotice && (
                    <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{modalDocNotice}</span>
                    </div>
                  )}
                  <div className="space-y-2.5">
                    {activeCompanyModal.special_attachments.map((att) => {
                      const requiresUpload =
                        att.requires_student_upload !== false;
                      const uploadedDoc =
                        uploadedDocsByCompany.get(activeCompanyModal.id)?.[
                          att.id
                        ];
                      const uploadKey = `${activeCompanyModal.id}:${att.id}`;
                      const isModalDriveOpen =
                        resolveCompanyDriveStatus(activeCompanyModal) ===
                        "Registration Open";
                      return (
                        <div
                          key={att.id}
                          className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {att.label || "Special Document"}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                requiresUpload
                                  ? uploadedDoc
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-900"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {requiresUpload
                                ? uploadedDoc
                                  ? "Document Uploaded"
                                  : "Upload Required from Student"
                                : "Company Reference"}
                            </span>
                          </div>
                          {att.value && (
                            <p className="text-slate-700 whitespace-pre-line">
                              {att.value}
                            </p>
                          )}
                          {att.file_url && (
                            <div>
                              <a
                                href={att.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#2f228c] hover:underline"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Reference File: {att.file_name || "Open File"}
                              </a>
                            </div>
                          )}

                          {requiresUpload && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-white px-3 py-2">
                              <div className="min-w-0">
                                {uploadedDoc ? (
                                  <a
                                    href={uploadedDoc.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate max-w-[220px]">
                                      {uploadedDoc.file_name}
                                    </span>
                                  </a>
                                ) : (
                                  <span className="text-slate-500">
                                    Upload requested document (PDF, DOC, Image, ZIP up to 10 MB)
                                  </span>
                                )}
                              </div>
                              <label
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  isModalDriveOpen
                                    ? "border-[#2f228c]/30 bg-[#2f228c]/[0.06] text-[#2f228c] hover:bg-[#2f228c]/15 cursor-pointer"
                                    : "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
                                }`}
                              >
                                {uploadingDocKey === uploadKey ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Upload className="h-3 w-3" />
                                )}
                                <span>
                                  {uploadedDoc
                                    ? "Replace Document"
                                    : "Upload Document"}
                                </span>
                                <input
                                  type="file"
                                  className="hidden"
                                  disabled={
                                    !isModalDriveOpen ||
                                    uploadingDocKey === uploadKey
                                  }
                                  onChange={(e) => {
                                    const f = e.target.files?.[0] ?? null;
                                    void handleSpecialDocUpload(
                                      activeCompanyModal.id,
                                      att.id,
                                      att.label || "Special Document",
                                      f
                                    );
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setActiveCompanyModal(null);
                  setModalDocNotice(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              {(() => {
                const isOpen =
                  resolveCompanyDriveStatus(activeCompanyModal) ===
                  "Registration Open";
                const elig = checkStudentEligibility(
                  student,
                  activeCompanyModal
                );
                const applied =
                  responseByCompany.get(activeCompanyModal.id) === "interested";
                const hasPlacementLock = placements.some(
                  (p) =>
                    p.company_name.toLowerCase() ===
                    activeCompanyModal.name.toLowerCase()
                );
                return (
                  <div className="flex items-center gap-2">
                    {applied && isOpen && !hasPlacementLock && (
                      <button
                        type="button"
                        disabled={respondingId === activeCompanyModal.id}
                        onClick={() =>
                          setConfirmWithdrawCompany(activeCompanyModal)
                        }
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                      >
                        Withdraw
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={applied || !isOpen || !elig.eligible}
                      onClick={() => handleApplyTrigger(activeCompanyModal)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed ${
                        applied
                          ? "bg-emerald-600 text-white"
                          : "bg-[#2f228c] text-white hover:bg-[#23186d] disabled:opacity-50"
                      }`}
                    >
                      {applied ? "Applied" : "Apply Now"}
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Withdraw Confirmation Modal */}
      {confirmWithdrawCompany && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Withdraw Application
            </h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to withdraw your application from{" "}
              <span className="font-semibold text-slate-900">
                {confirmWithdrawCompany.name}
              </span>
              ?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmWithdrawCompany(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Application
              </button>
              <button
                type="button"
                disabled={respondingId === confirmWithdrawCompany.id}
                onClick={async () => {
                  const target = confirmWithdrawCompany;
                  setConfirmWithdrawCompany(null);
                  await handleWithdraw(target.id);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Yes, Withdraw
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apply Confirmation Modal */}
      {confirmApplyCompany && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Confirm Application
            </h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to apply to{" "}
              <span className="font-semibold text-slate-900">
                {confirmApplyCompany.name}
              </span>
              ?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmApplyCompany(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                No
              </button>
              <button
                type="button"
                disabled={respondingId === confirmApplyCompany.id}
                onClick={async () => {
                  const target = confirmApplyCompany;
                  setConfirmApplyCompany(null);
                  await handleRespond(target.id, "interested");
                }}
                className="rounded-xl bg-[#2f228c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#23186d] cursor-pointer"
              >
                Yes, Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
