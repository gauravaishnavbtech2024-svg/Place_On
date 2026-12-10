"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  FilterX,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { COURSES, getCourseConfig } from "@/lib/constants";
import { calculateAverageScore, formatBoardScore } from "@/lib/eligibility";
import type {
  AdminProfile,
  BacklogEntry,
  BoardScoreType,
  Company,
  CompanyResponse,
  PreRegisteredStudent,
  StudentPlacement,
  StudentPlacementStatus,
  StudentProfile,
} from "@/lib/types";

interface UnifiedStudentDirectoryProps {
  students: StudentProfile[];
  preRegisteredStudents: PreRegisteredStudent[];
  companies: Company[];
  responses: CompanyResponse[];
  placements: StudentPlacement[];
  adminProfiles: AdminProfile[];
  canEditSelections?: boolean;
  onPlacementsChange?: (next: StudentPlacement[]) => void;
}

interface MergedStudentRow {
  email: string;
  studentId: string | null;
  fullName: string;
  enrolmentNo: string;
  passoutYear: string;
  program: string;
  course: string;
  branch: string;
  currentYear: number;
  currentSemester: number;
  tenthLabel: string;
  twelfthLabel: string;
  graduationLabel: string;
  hasBacklog: boolean;
  backlogs: BacklogEntry[];
  specialAchievements: string;
  internships: string;
  projects: string;
  avgScoreLabel: string;
  avgScoreNumeric: number;
  resumePath: string | null;
  resumeFilename: string | null;
  profileCompleted: boolean;
  isPreRegistered: boolean;
  hasLoggedIn: boolean;
  contactPersonal: string;
  personalEmail: string;
  coordinator: string;
  interestedCompanies: Company[];
  studentPlacements: StudentPlacement[];
  maxCtcLpa: number;
  involvedAdmins: Set<string>;
}

function extractPassoutYear(
  batch: string | null | undefined,
  currentYear: number,
  course: string
): string {
  if (batch) {
    const m = batch.match(/(\d{4})\s*[-–]\s*(\d{2,4})/);
    if (m) {
      const end = m[2];
      return end.length === 2 ? `${m[1].slice(0, 2)}${end}` : end;
    }
    const y4 = batch.match(/20\d{2}/);
    if (y4) return y4[0];
  }
  const cfg = getCourseConfig(course);
  const remaining = Math.max(0, cfg.maxYears - currentYear);
  return String(new Date().getFullYear() + remaining + 1);
}

function parseCtcNumber(ctc?: string | null): number {
  if (!ctc) return 0;
  const matches = ctc.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return 0;
  const nums = matches.map(Number).filter(Number.isFinite);
  return nums.length > 0 ? Math.max(...nums) : 0;
}

export function UnifiedStudentDirectory({
  students,
  preRegisteredStudents,
  companies,
  responses,
  placements,
  adminProfiles,
  canEditSelections = false,
  onPlacementsChange,
}: UnifiedStudentDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [passoutYearFilter, setPassoutYearFilter] = useState("ALL");
  const [adminFilter, setAdminFilter] = useState("ALL");
  const [minCtcFilter, setMinCtcFilter] = useState("0");
  const [selectionFilter, setSelectionFilter] = useState("ALL");
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [nameSort, setNameSort] = useState<"none" | "asc" | "desc">("asc");
  const [sortBy, setSortBy] = useState<
    | "default"
    | "year_desc"
    | "passout_asc"
    | "ctc_desc"
    | "score_desc"
    | "interest_desc"
    | "selections_desc"
  >("default");

  // Modal state for marking a student selected/placed (Admin only)
  const [markingStudent, setMarkingStudent] = useState<MergedStudentRow | null>(
    null
  );
  const [selCompanyId, setSelCompanyId] = useState("");
  const [selCompanyName, setSelCompanyName] = useState("");
  const [selPackage, setSelPackage] = useState("");
  const [selStatus, setSelStatus] =
    useState<StudentPlacementStatus>("Selected");
  const [selRemarks, setSelRemarks] = useState("");
  const [savingSel, setSavingSel] = useState(false);

  const adminNameByEmail = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of adminProfiles) {
      m.set(p.email.toLowerCase(), p.display_name);
    }
    return m;
  }, [adminProfiles]);

  const companyById = useMemo(() => {
    const m = new Map<string, Company>();
    for (const c of companies) m.set(c.id, c);
    return m;
  }, [companies]);

  const interestedByStudentId = useMemo(() => {
    const m = new Map<string, Company[]>();
    for (const r of responses) {
      if (r.status !== "interested") continue;
      const c = companyById.get(r.company_id);
      if (!c) continue;
      const arr = m.get(r.student_id) ?? [];
      arr.push(c);
      m.set(r.student_id, arr);
    }
    return m;
  }, [responses, companyById]);

  const placementsByEmail = useMemo(() => {
    const m = new Map<string, StudentPlacement[]>();
    for (const p of placements) {
      const em = p.student_email.toLowerCase();
      const arr = m.get(em) ?? [];
      arr.push(p);
      m.set(em, arr);
    }
    return m;
  }, [placements]);

  const mergedRows = useMemo<MergedStudentRow[]>(() => {
    const studentByEmail = new Map<string, StudentProfile>();
    for (const s of students) {
      studentByEmail.set(s.email.toLowerCase(), s);
    }
    const preByEmail = new Map<string, PreRegisteredStudent>();
    for (const p of preRegisteredStudents) {
      preByEmail.set(p.email.toLowerCase(), p);
    }

    const allEmails = new Set<string>([
      ...studentByEmail.keys(),
      ...preByEmail.keys(),
    ]);

    const rows: MergedStudentRow[] = [];
    for (const em of allEmails) {
      const st = studentByEmail.get(em);
      const pre = preByEmail.get(em);
      const interested = st ? interestedByStudentId.get(st.id) ?? [] : [];
      const stPlacements = placementsByEmail.get(em) ?? [];

      const course = st?.course || pre?.course || "B.Tech";
      const branch = st?.branch || pre?.branch || "";
      const currentYear = st?.current_year || pre?.current_year || 1;
      const currentSemester =
        st?.current_semester || pre?.current_semester || 1;

      let avgScoreLabel = "—";
      let avgScoreNumeric = 0;
      if (st && Array.isArray(st.semester_scores) && st.semester_scores.length > 0) {
        const calc = calculateAverageScore(st.semester_scores, st.score_type);
        if (calc.average !== null) {
          avgScoreNumeric = calc.average;
          avgScoreLabel = `${calc.average.toFixed(2)} ${
            st.score_type === "CGPA" ? "CGPA" : "%"
          }`;
        }
      }

      const ctcCandidates = [
        ...stPlacements.map((p) => p.ctc_lpa ?? parseCtcNumber(p.package_ctc)),
        ...interested.map((c) => parseCtcNumber(c.package_ctc)),
      ];
      const maxCtcLpa =
        ctcCandidates.length > 0 ? Math.max(...ctcCandidates) : 0;

      const involvedAdmins = new Set<string>();
      for (const c of interested) {
        if (c.created_by) involvedAdmins.add(c.created_by.toLowerCase());
      }
      for (const p of stPlacements) {
        if (p.admin_email) involvedAdmins.add(p.admin_email.toLowerCase());
      }

      const tenthLabel = st
        ? formatBoardScore(st.tenth_percentage, st.tenth_score_type as BoardScoreType | undefined)
        : "—";
      const twelfthLabel = st
        ? formatBoardScore(st.twelfth_percentage, st.twelfth_score_type as BoardScoreType | undefined)
        : "—";
      const graduationLabel =
        st && st.graduation_score !== null && st.graduation_score !== undefined
          ? `${st.graduation_degree ? `${st.graduation_degree}: ` : ""}${formatBoardScore(
              st.graduation_score,
              st.graduation_score_type as BoardScoreType | undefined
            )}`
          : "";

      rows.push({
        email: em,
        studentId: st?.id ?? null,
        fullName: st?.full_name || pre?.full_name || em,
        enrolmentNo: pre?.enrolment_no || "",
        passoutYear: extractPassoutYear(pre?.batch, currentYear, course),
        program: pre?.program || `${course}${branch ? ` (${branch})` : ""}`,
        course,
        branch,
        currentYear,
        currentSemester,
        tenthLabel,
        twelfthLabel,
        graduationLabel,
        hasBacklog: Boolean(st?.has_backlog),
        backlogs: Array.isArray(st?.backlogs) ? st.backlogs : [],
        specialAchievements: st?.achievements_till_12th || "",
        internships: st?.internships || "",
        projects: st?.projects || "",
        avgScoreLabel,
        avgScoreNumeric,
        resumePath: st?.resume_path ?? null,
        resumeFilename: st?.resume_filename ?? null,
        profileCompleted: Boolean(st?.profile_completed),
        isPreRegistered: Boolean(pre),
        hasLoggedIn: Boolean(st),
        contactPersonal: pre?.contact_personal || "",
        personalEmail: pre?.personal_email || "",
        coordinator: pre?.coordinator || "",
        interestedCompanies: interested,
        studentPlacements: stPlacements,
        maxCtcLpa,
        involvedAdmins,
      });
    }
    return rows;
  }, [
    students,
    preRegisteredStudents,
    interestedByStudentId,
    placementsByEmail,
  ]);

  const passoutYearOptions = useMemo(() => {
    const s = new Set<string>();
    for (const r of mergedRows) {
      if (r.passoutYear) s.add(r.passoutYear);
    }
    return Array.from(s).sort();
  }, [mergedRows]);

  const companyOptions = useMemo(() => {
    const s = new Set<string>();
    for (const c of companies) s.add(c.name);
    for (const p of placements) s.add(p.company_name);
    return Array.from(s).sort();
  }, [companies, placements]);

  const adminOptions = useMemo(() => {
    const s = new Set<string>();
    for (const c of companies) {
      if (c.created_by) s.add(c.created_by.toLowerCase());
    }
    for (const p of placements) {
      if (p.admin_email) s.add(p.admin_email.toLowerCase());
    }
    return Array.from(s).sort();
  }, [companies, placements]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minCtc = Number(minCtcFilter) || 0;

    const list = mergedRows.filter((r) => {
      if (yearFilter !== "ALL" && String(r.currentYear) !== yearFilter) {
        return false;
      }
      if (
        passoutYearFilter !== "ALL" &&
        r.passoutYear !== passoutYearFilter
      ) {
        return false;
      }
      if (courseFilter !== "ALL" && r.course !== courseFilter) return false;

      if (companyFilter !== "ALL") {
        const matchInt = r.interestedCompanies.some(
          (c) => c.name === companyFilter
        );
        const matchPlaced = r.studentPlacements.some(
          (p) => p.company_name === companyFilter
        );
        if (!matchInt && !matchPlaced) return false;
      }

      if (adminFilter !== "ALL") {
        if (!r.involvedAdmins.has(adminFilter)) return false;
      }

      if (minCtc > 0 && r.maxCtcLpa < minCtc) return false;

      if (selectionFilter === "SELECTED") {
        if (
          !r.studentPlacements.some(
            (p) => p.status === "Selected" || p.status === "Offer Accepted"
          )
        ) {
          return false;
        }
      } else if (selectionFilter === "SELECTED_ONLY") {
        if (!r.studentPlacements.some((p) => p.status === "Selected")) {
          return false;
        }
      } else if (selectionFilter === "OFFER_ACCEPTED") {
        if (!r.studentPlacements.some((p) => p.status === "Offer Accepted")) {
          return false;
        }
      } else if (selectionFilter === "NOT_SELECTED") {
        if (!r.studentPlacements.some((p) => p.status === "Not Selected")) {
          return false;
        }
      } else if (selectionFilter === "SHORTLISTED") {
        if (!r.studentPlacements.some((p) => p.status === "Shortlisted")) {
          return false;
        }
      } else if (selectionFilter === "ANY_PLACEMENT") {
        if (r.studentPlacements.length === 0) return false;
      } else if (selectionFilter === "INTERESTED_ONLY") {
        if (
          r.interestedCompanies.length === 0 ||
          r.studentPlacements.length > 0
        ) {
          return false;
        }
      } else if (selectionFilter === "NOT_PLACED") {
        if (r.studentPlacements.length > 0) return false;
      }

      if (statusFilter === "CV_UPLOADED" && !r.resumePath) return false;
      if (statusFilter === "CV_MISSING" && r.resumePath) return false;
      if (
        statusFilter === "PRE_REG_PENDING" &&
        !(r.isPreRegistered && !r.hasLoggedIn)
      ) {
        return false;
      }
      if (statusFilter === "PROFILE_COMPLETE" && !r.profileCompleted) {
        return false;
      }

      if (q) {
        const hay = `${r.fullName} ${r.email} ${r.enrolmentNo} ${r.passoutYear} ${r.program} ${r.branch} ${r.personalEmail} ${r.contactPersonal} ${r.coordinator} ${r.specialAchievements} ${r.internships} ${r.projects} ${r.interestedCompanies.map((c) => c.name).join(" ")} ${r.studentPlacements.map((p) => p.company_name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (nameSort === "asc") {
        const cmp = a.fullName.localeCompare(b.fullName);
        if (sortBy === "default") return cmp;
      } else if (nameSort === "desc") {
        const cmp = b.fullName.localeCompare(a.fullName);
        if (sortBy === "default") return cmp;
      }

      switch (sortBy) {
        case "year_desc":
          return b.currentYear - a.currentYear || a.fullName.localeCompare(b.fullName);
        case "passout_asc":
          return a.passoutYear.localeCompare(b.passoutYear) || a.fullName.localeCompare(b.fullName);
        case "ctc_desc":
          return b.maxCtcLpa - a.maxCtcLpa;
        case "score_desc":
          return b.avgScoreNumeric - a.avgScoreNumeric;
        case "interest_desc":
          return b.interestedCompanies.length - a.interestedCompanies.length;
        case "selections_desc":
          return b.studentPlacements.length - a.studentPlacements.length;
        default:
          return nameSort === "desc"
            ? b.fullName.localeCompare(a.fullName)
            : a.fullName.localeCompare(b.fullName);
      }
    });

    return list;
  }, [
    mergedRows,
    searchQuery,
    yearFilter,
    passoutYearFilter,
    courseFilter,
    companyFilter,
    adminFilter,
    minCtcFilter,
    selectionFilter,
    statusFilter,
    nameSort,
    sortBy,
  ]);

  function resetAllFilters() {
    setSearchQuery("");
    setCompanyFilter("ALL");
    setYearFilter("ALL");
    setPassoutYearFilter("ALL");
    setAdminFilter("ALL");
    setMinCtcFilter("0");
    setSelectionFilter("ALL");
    setCourseFilter("ALL");
    setStatusFilter("ALL");
    setNameSort("asc");
    setSortBy("default");
  }

  function exportStudentsExcel() {
    const rows = filteredRows.map((r, idx) => ({
      "S.No.": idx + 1,
      "Student Name": r.fullName,
      "College Email": r.email,
      "Enrolment No.": r.enrolmentNo,
      "Passout Year": r.passoutYear,
      Course: r.course,
      Branch: r.branch,
      Year: r.currentYear,
      Semester: r.currentSemester,
      "10th Marks": r.tenthLabel,
      "12th Marks": r.twelfthLabel,
      Graduation: r.graduationLabel || "—",
      "Avg Score": r.avgScoreLabel,
      Backlogs: r.hasBacklog
        ? r.backlogs.map((b) => `Sem ${b.semester}: ${b.subject}`).join("; ")
        : "No",
      "Special Achievements": r.specialAchievements,
      Internships: r.internships,
      Projects: r.projects,
      "Companies Attended": r.interestedCompanies.length,
      "CV Uploaded": r.resumePath ? "Yes" : "No",
      "Applied Companies": r.interestedCompanies
        .map((c) => `${c.name} (${c.package_ctc})`)
        .join("; "),
      "Selection / Placement": r.studentPlacements
        .map((p) => `${p.company_name} [${p.status}${p.package_ctc ? ` - ${p.package_ctc}` : ""}]`)
        .join("; "),
      "Max CTC (LPA)": r.maxCtcLpa || "",
      Contact: r.contactPersonal,
      Coordinator: r.coordinator,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(
      wb,
      `PlaceOn_Students_Filtered_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  }

  async function handleSavePlacement(e: React.FormEvent) {
    e.preventDefault();
    if (!markingStudent || !selCompanyName.trim()) return;
    setSavingSel(true);
    try {
      const res = await fetch("/api/admin/student-placements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_email: markingStudent.email,
          student_name: markingStudent.fullName,
          company_id: selCompanyId || null,
          company_name: selCompanyName.trim(),
          package_ctc: selPackage.trim(),
          status: selStatus,
          remarks: selRemarks.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.placement && onPlacementsChange) {
        const rest = placements.filter((p) => p.id !== data.placement.id);
        onPlacementsChange([data.placement, ...rest]);
        setMarkingStudent(null);
        setSelCompanyId("");
        setSelCompanyName("");
        setSelPackage("");
        setSelRemarks("");
      }
    } finally {
      setSavingSel(false);
    }
  }

  async function handleDeletePlacement(id: string) {
    const res = await fetch(
      `/api/admin/student-placements?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok && onPlacementsChange) {
      onPlacementsChange(placements.filter((p) => p.id !== id));
    }
  }

  const cvUploadedCount = useMemo(
    () => mergedRows.filter((r) => Boolean(r.resumePath)).length,
    [mergedRows]
  );
  const placedCount = useMemo(
    () => mergedRows.filter((r) => r.studentPlacements.length > 0).length,
    [mergedRows]
  );

  return (
    <div className="space-y-4">
      {/* Quick Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Students
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {mergedRows.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Matching Filters
          </p>
          <p className="mt-1 text-2xl font-extrabold text-blue-700">
            {filteredRows.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            CV Uploaded
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">
            {cvUploadedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Placed / Shortlisted
          </p>
          <p className="mt-1 text-2xl font-extrabold text-purple-700">
            {placedCount}
          </p>
        </div>
      </div>

      {/* Filters & Sorting Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="h-4 w-4 text-blue-600" />
            Student Directory — Filter &amp; Sort ({filteredRows.length} of{" "}
            {mergedRows.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-blue-600"
            >
              <FilterX className="h-3.5 w-3.5" />
              Reset Filters
            </button>
            <button
              type="button"
              onClick={exportStudentsExcel}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, enrolment no., branch, company..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">Company-wise: All Companies</option>
            {companyOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">Year-wise: All Years</option>
            <option value="1">1st Year</option>
            <option value="2">2nd Year</option>
            <option value="3">3rd Year</option>
            <option value="4">4th Year (Final)</option>
          </select>

          <select
            value={passoutYearFilter}
            onChange={(e) => setPassoutYearFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">Passout Year: All</option>
            {passoutYearOptions.map((y) => (
              <option key={y} value={y}>
                Passout {y}
              </option>
            ))}
          </select>

          <select
            value={adminFilter}
            onChange={(e) => setAdminFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">Placement Officer: All</option>
            {adminOptions.map((em) => (
              <option key={em} value={em}>
                {adminNameByEmail.get(em) || em}
              </option>
            ))}
          </select>

          <select
            value={minCtcFilter}
            onChange={(e) => setMinCtcFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="0">CTC-wise: Any Package</option>
            <option value="3">CTC &ge; 3 LPA</option>
            <option value="5">CTC &ge; 5 LPA</option>
            <option value="8">CTC &ge; 8 LPA</option>
            <option value="10">CTC &ge; 10 LPA</option>
            <option value="15">CTC &ge; 15 LPA</option>
          </select>

          <select
            value={selectionFilter}
            onChange={(e) => setSelectionFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">Selection-wise: All Students</option>
            <option value="SELECTED">Selected / Offer Accepted</option>
            <option value="SELECTED_ONLY">Selected Only</option>
            <option value="OFFER_ACCEPTED">Offer Accepted Only</option>
            <option value="SHORTLISTED">Shortlisted</option>
            <option value="NOT_SELECTED">Not Selected</option>
            <option value="ANY_PLACEMENT">Any Placement Record</option>
            <option value="INTERESTED_ONLY">Applied (Not Placed Yet)</option>
            <option value="NOT_PLACED">Not Placed Yet</option>
          </select>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">Course: All</option>
            {COURSES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">CV / Profile: All</option>
            <option value="CV_UPLOADED">CV Uploaded</option>
            <option value="CV_MISSING">CV Missing</option>
            <option value="PRE_REG_PENDING">Pre-Registered (Pending Login)</option>
            <option value="PROFILE_COMPLETE">Profile Complete</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as
                  | "default"
                  | "year_desc"
                  | "passout_asc"
                  | "ctc_desc"
                  | "score_desc"
                  | "interest_desc"
                  | "selections_desc"
              )
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="default">Sort: By Name Header</option>
            <option value="year_desc">Sort: Year (High→Low)</option>
            <option value="passout_asc">Sort: Passout Year</option>
            <option value="ctc_desc">Sort: Max CTC (High→Low)</option>
            <option value="score_desc">Sort: Avg Score (High→Low)</option>
            <option value="interest_desc">Sort: Companies Attended</option>
            <option value="selections_desc">Sort: Selections Count</option>
          </select>
        </div>
      </div>

      {/* Unified Student Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-3 py-3">S.No.</th>
              <th className="px-3 py-3">
                <div className="flex items-center gap-1.5">
                  <span>Name</span>
                  <select
                    aria-label="Sort by name"
                    value={nameSort}
                    onChange={(e) => {
                      setNameSort(e.target.value as "none" | "asc" | "desc");
                      setSortBy("default");
                    }}
                    className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold normal-case text-slate-700"
                  >
                    <option value="asc">A → Z</option>
                    <option value="desc">Z → A</option>
                    <option value="none">Default</option>
                  </select>
                </div>
              </th>
              <th className="px-3 py-3">Passout / Program</th>
              <th className="px-3 py-3">Year / Sem</th>
              <th className="px-3 py-3">Academics &amp; Backlogs</th>
              <th className="px-3 py-3">Experience &amp; Projects</th>
              <th className="px-3 py-3">CV Status</th>
              <th className="px-3 py-3 text-center">Attended</th>
              <th className="px-3 py-3">Applied Companies (CTC / PO)</th>
              <th className="px-3 py-3">Selection / Placement</th>
              {canEditSelections && (
                <th className="px-3 py-3 text-right">Action</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={canEditSelections ? 11 : 10}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  No students match your active filters.
                </td>
              </tr>
            ) : (
              filteredRows.map((r, idx) => (
                <tr key={r.email} className="hover:bg-slate-50/80 align-top">
                  <td className="px-3 py-3 text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-3">
                    <div className="font-bold text-slate-900">{r.fullName}</div>
                    <div className="text-[11px] text-slate-500">{r.email}</div>
                    {r.enrolmentNo && (
                      <div className="text-[11px] font-mono text-slate-500">
                        {r.enrolmentNo}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium text-slate-800">
                      {r.program}
                    </div>
                    {r.passoutYear && (
                      <span className="mt-0.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        Passout: {r.passoutYear}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                    Yr {r.currentYear} / Sem {r.currentSemester}
                  </td>
                  <td className="px-3 py-3 text-slate-700 min-w-[170px]">
                    <div>Avg: {r.avgScoreLabel}</div>
                    <div className="text-[11px] text-slate-500">
                      10th: {r.tenthLabel} | 12th: {r.twelfthLabel}
                    </div>
                    {r.graduationLabel && (
                      <div className="text-[11px] font-medium text-blue-700">
                        Grad: {r.graduationLabel}
                      </div>
                    )}
                    <div className="mt-0.5 text-[11px]">
                      {r.hasBacklog ? (
                        <span className="font-semibold text-rose-700">
                          Backlog:{" "}
                          {r.backlogs
                            .map((b) => `S${b.semester} (${b.subject})`)
                            .join(", ")}
                        </span>
                      ) : (
                        <span className="text-emerald-700">No Backlog</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[11px] text-slate-600 max-w-[200px]">
                    {r.specialAchievements && (
                      <div>
                        <span className="font-semibold text-slate-700">Ach:</span>{" "}
                        {r.specialAchievements}
                      </div>
                    )}
                    {r.internships && (
                      <div>
                        <span className="font-semibold text-slate-700">Int:</span>{" "}
                        {r.internships}
                      </div>
                    )}
                    {r.projects && (
                      <div>
                        <span className="font-semibold text-slate-700">Proj:</span>{" "}
                        {r.projects}
                      </div>
                    )}
                    {!r.specialAchievements && !r.internships && !r.projects && "—"}
                  </td>
                  <td className="px-3 py-3">
                    {r.resumePath && r.studentId ? (
                      <a
                        href={`/api/resumes/${r.studentId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        View CV
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : r.isPreRegistered && !r.hasLoggedIn ? (
                      <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                        Pending Login
                      </span>
                    ) : (
                      <span className="inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                        CV Missing
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="inline-flex min-w-[28px] justify-center rounded-full bg-blue-50 px-2 py-0.5 font-bold text-blue-700">
                      {r.interestedCompanies.length}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {r.interestedCompanies.length === 0 ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {r.interestedCompanies.map((c) => (
                          <span
                            key={c.id}
                            className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                            title={`Placement Officer: ${
                              adminNameByEmail.get(c.created_by.toLowerCase()) ||
                              c.created_by
                            }`}
                          >
                            {c.name} ({c.package_ctc})
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {r.studentPlacements.length === 0 ? (
                      <span className="text-slate-400">Not Placed</span>
                    ) : (
                      <div className="space-y-1">
                        {r.studentPlacements.map((p) => (
                          <div
                            key={p.id}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                              p.status === "Not Selected"
                                ? "bg-rose-50 text-rose-700"
                                : p.status === "Shortlisted"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            <Award className="h-3 w-3 shrink-0" />
                            <span>
                              {p.company_name}
                              {p.package_ctc ? ` (${p.package_ctc})` : ""} —{" "}
                              {p.status}
                            </span>
                            {canEditSelections && (
                              <button
                                type="button"
                                onClick={() => handleDeletePlacement(p.id)}
                                className="rounded p-0.5 opacity-70 hover:bg-black/5 hover:text-rose-600"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  {canEditSelections && (
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setMarkingStudent(r);
                          const firstCo = r.interestedCompanies[0];
                          setSelCompanyId(firstCo?.id ?? "");
                          setSelCompanyName(firstCo?.name ?? "");
                          setSelPackage(firstCo?.package_ctc ?? "");
                          setSelStatus("Selected");
                          setSelRemarks("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Plus className="h-3 w-3" />
                        Mark Selected
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mark Student Selected Modal */}
      {markingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSavePlacement}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Mark Selection: {markingStudent.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setMarkingStudent(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Pick from Posted Companies (optional)
                </label>
                <select
                  value={selCompanyId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setSelCompanyId(cid);
                    const c = companyById.get(cid);
                    if (c) {
                      setSelCompanyName(c.name);
                      setSelPackage(c.package_ctc);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="">-- Select or type custom below --</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.package_ctc})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={selCompanyName}
                  onChange={(e) => setSelCompanyName(e.target.value)}
                  placeholder="Company Name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Package / CTC
                  </label>
                  <input
                    type="text"
                    value={selPackage}
                    onChange={(e) => setSelPackage(e.target.value)}
                    placeholder="e.g. 6.5 LPA"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Selection Status
                  </label>
                  <select
                    value={selStatus}
                    onChange={(e) =>
                      setSelStatus(e.target.value as StudentPlacementStatus)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <option value="Selected">Selected</option>
                    <option value="Not Selected">Not Selected</option>
                    <option value="Shortlisted">Shortlisted</option>
                    <option value="Offer Accepted">Offer Accepted</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Remarks
                </label>
                <input
                  type="text"
                  value={selRemarks}
                  onChange={(e) => setSelRemarks(e.target.value)}
                  placeholder="Optional notes"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMarkingStudent(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {savingSel && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Selection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
