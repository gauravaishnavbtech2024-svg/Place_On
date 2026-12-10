"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  Filter,
  Landmark,
  Mail,
  MapPin,
  Paperclip,
  Search,
  Target,
  UserCheck,
  Users,
} from "lucide-react";
import { AppHeader } from "./AppHeader";
import { CompanySortSelect } from "./CompanySortSelect";
import { LeadershipPipelineTabs } from "./LeadershipPipelineTabs";
import { SignOutButton } from "./SignOutButton";
import { UnifiedStudentDirectory } from "./UnifiedStudentDirectory";
import { sortCompanies, type CompanySortOption } from "@/lib/companySort";
import {
  parseCompanyRoles,
  resolveCompanyDriveStatus,
} from "@/lib/companyValidation";
import { COURSES, PLACEMENT_DRIVE_STATUSES } from "@/lib/constants";
import { formatDateOnly, formatDateTime } from "@/lib/dateFormat";
import {
  calculateAverageScore,
  formatBoardScore,
  formatSemesterScores,
} from "@/lib/eligibility";
import { downloadInterestedStudentsPdf } from "@/lib/pdf";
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

interface LeadershipDashboardClientProps {
  viewerEmail: string;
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

type StudentSortOption = "interest_desc" | "interest_asc" | "name_asc";

export function LeadershipDashboardClient({
  viewerEmail,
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
}: LeadershipDashboardClientProps) {
  const [adminProfiles, setAdminProfiles] =
    useState<AdminProfile[]>(initialAdminProfiles);
  const [activeTab, setActiveTab] = useState<
    "companies" | "students" | "pipeline" | "placements" | "targets"
  >("companies");

  // Tab 1: Companies & Placement Officer Filter State
  const [adminFilter, setAdminFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [companyQuery, setCompanyQuery] = useState("");
  const [companySortBy, setCompanySortBy] =
    useState<CompanySortOption>("posted_desc");
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    initialCompanies[0]?.id ?? null
  );

  // Tab 2: Student Interest Tracker State
  const [studentQuery, setStudentQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [interestFilter, setInterestFilter] = useState<
    "ALL" | "ONE_PLUS" | "TWO_PLUS" | "ZERO"
  >("ALL");
  const [studentSortBy, setStudentSortBy] =
    useState<StudentSortOption>("interest_desc");

  const responseByCompanyStudent = useMemo(() => {
    const map = new Map<string, CompanyResponse>();
    for (const r of initialResponses) {
      map.set(`${r.company_id}:${r.student_id}`, r);
    }
    return map;
  }, [initialResponses]);

  const studentById = useMemo(() => {
    const map = new Map<string, StudentProfile>();
    for (const s of initialStudents) {
      map.set(s.id, s);
    }
    return map;
  }, [initialStudents]);

  const companyById = useMemo(() => {
    const map = new Map<string, Company>();
    for (const c of initialCompanies) {
      map.set(c.id, c);
    }
    return map;
  }, [initialCompanies]);

  // Per-company interested / declined counts
  const countsByCompany = useMemo(() => {
    const map = new Map<
      string,
      { interested: StudentProfile[]; notInterestedCount: number }
    >();
    for (const c of initialCompanies) {
      map.set(c.id, { interested: [], notInterestedCount: 0 });
    }
    for (const r of initialResponses) {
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
  }, [initialCompanies, initialResponses, studentById]);

  // Per-student interested companies list
  const interestedCompaniesByStudent = useMemo(() => {
    const map = new Map<string, Company[]>();
    for (const s of initialStudents) {
      map.set(s.id, []);
    }
    for (const r of initialResponses) {
      if (r.status !== "interested") continue;
      const company = companyById.get(r.company_id);
      const list = map.get(r.student_id);
      if (company && list) {
        list.push(company);
      }
    }
    return map;
  }, [initialStudents, initialResponses, companyById]);

  // Admin activity summary: which admin posted how many companies & total interested
  const adminSummaries = useMemo(() => {
    const map = new Map<
      string,
      { email: string; companyCount: number; interestedTotal: number }
    >();
    for (const c of initialCompanies) {
      const adminEmail = (c.created_by || "Unknown").toLowerCase();
      const existing = map.get(adminEmail) ?? {
        email: adminEmail,
        companyCount: 0,
        interestedTotal: 0,
      };
      existing.companyCount += 1;
      existing.interestedTotal +=
        countsByCompany.get(c.id)?.interested.length ?? 0;
      map.set(adminEmail, existing);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.companyCount - a.companyCount
    );
  }, [initialCompanies, countsByCompany]);

  const filteredAndSortedCompanies = useMemo(() => {
    const q = companyQuery.trim().toLowerCase();
    const filtered = initialCompanies.filter((c) => {
      const adminEmail = (c.created_by || "").toLowerCase();
      if (adminFilter !== "ALL" && adminEmail !== adminFilter) return false;

      const cStatus = resolveCompanyDriveStatus(c);
      if (statusFilter !== "ALL" && cStatus !== statusFilter) return false;

      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        adminEmail.includes(q)
      );
    });
    return sortCompanies(filtered, companySortBy);
  }, [
    initialCompanies,
    adminFilter,
    statusFilter,
    companyQuery,
    companySortBy,
  ]);

  // Keep selectedCompanyId synced when filters hide the previously selected company
  useEffect(() => {
    if (filteredAndSortedCompanies.length === 0) {
      setSelectedCompanyId(null);
      return;
    }
    if (
      !selectedCompanyId ||
      !filteredAndSortedCompanies.some((c) => c.id === selectedCompanyId)
    ) {
      setSelectedCompanyId(filteredAndSortedCompanies[0].id);
    }
  }, [filteredAndSortedCompanies, selectedCompanyId]);

  const selectedCompany = useMemo(
    () =>
      filteredAndSortedCompanies.find((c) => c.id === selectedCompanyId) ??
      null,
    [filteredAndSortedCompanies, selectedCompanyId]
  );

  const selectedInterestedStudents = useMemo(() => {
    if (!selectedCompany) return [];
    return countsByCompany.get(selectedCompany.id)?.interested ?? [];
  }, [selectedCompany, countsByCompany]);

  // Student Interest Tracker rows
  const filteredAndSortedStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    const rows = initialStudents
      .map((s) => ({
        student: s,
        interestedCompanies: interestedCompaniesByStudent.get(s.id) ?? [],
      }))
      .filter(({ student: s, interestedCompanies }) => {
        if (courseFilter !== "ALL" && s.course !== courseFilter) return false;
        if (yearFilter !== "ALL" && String(s.current_year) !== yearFilter)
          return false;

        if (interestFilter === "ONE_PLUS" && interestedCompanies.length < 1)
          return false;
        if (interestFilter === "TWO_PLUS" && interestedCompanies.length < 2)
          return false;
        if (interestFilter === "ZERO" && interestedCompanies.length !== 0)
          return false;

        if (!q) return true;
        const matchesStudent =
          s.full_name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.branch.toLowerCase().includes(q);
        const matchesCompany = interestedCompanies.some(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.role.toLowerCase().includes(q)
        );
        return matchesStudent || matchesCompany;
      });

    return rows.sort((a, b) => {
      if (studentSortBy === "interest_desc") {
        const diff =
          b.interestedCompanies.length - a.interestedCompanies.length;
        if (diff !== 0) return diff;
        return (a.student.full_name || a.student.email).localeCompare(
          b.student.full_name || b.student.email
        );
      }
      if (studentSortBy === "interest_asc") {
        const diff =
          a.interestedCompanies.length - b.interestedCompanies.length;
        if (diff !== 0) return diff;
        return (a.student.full_name || a.student.email).localeCompare(
          b.student.full_name || b.student.email
        );
      }
      return (a.student.full_name || a.student.email).localeCompare(
        b.student.full_name || b.student.email
      );
    });
  }, [
    initialStudents,
    interestedCompaniesByStudent,
    studentQuery,
    courseFilter,
    yearFilter,
    interestFilter,
    studentSortBy,
  ]);

  const activeInterestedStudentsCount = useMemo(
    () =>
      initialStudents.filter(
        (s) => (interestedCompaniesByStudent.get(s.id)?.length ?? 0) > 0
      ).length,
    [initialStudents, interestedCompaniesByStudent]
  );

  const totalInterestedCount = useMemo(
    () => initialResponses.filter((r) => r.status === "interested").length,
    [initialResponses]
  );

  return (
    <div className="min-h-screen bg-[#fdfeff]">
      <AppHeader
        href="/leadership"
        subtitle="Dean / Director / HoD Portal"
        maxWidthClass="max-w-7xl"
        rightContent={
          <>
            <div className="hidden lg:flex flex-col items-end">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f228c]">
                <Landmark className="h-3.5 w-3.5 text-[#d7201c]" />
                Leadership Oversight
              </span>
              <span className="text-xs text-slate-500">{viewerEmail}</span>
            </div>
            <SignOutButton />
          </>
        }
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        {/* Executive Summary Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Posted Companies
              </span>
              <Building2 className="h-5 w-5 text-[#d7201c]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#18162b]">
              {initialCompanies.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Posted by {adminSummaries.length} Placement Officer(s)
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Participating Students
              </span>
              <Users className="h-5 w-5 text-[#2f228c]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#18162b]">
              {activeInterestedStudentsCount}{" "}
              <span className="text-base font-semibold text-slate-400">
                / {initialStudents.length}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Students interested in at least 1 company
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Interest Entries
              </span>
              <CheckCircle2 className="h-5 w-5 text-[#2f228c]" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#18162b]">
              {totalInterestedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Avg{" "}
              {activeInterestedStudentsCount > 0
                ? (
                    totalInterestedCount / activeInterestedStudentsCount
                  ).toFixed(1)
                : "0.0"}{" "}
              companies per participating student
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
            Companies by Placement Officer ({initialCompanies.length})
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
            <UserCheck className="h-4 w-4" />
            Student Interest Tracker ({initialStudents.length})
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
            <Briefcase className="h-4 w-4" />
            Pipeline Drives ({initialDrives.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("placements")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "placements"
                ? "border-[#2f228c] text-[#2f228c]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Award className="h-4 w-4" />
            No. of Placements ({initialSelections.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("targets")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "targets"
                ? "border-[#2f228c] text-[#2f228c]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Target className="h-4 w-4" />
            Weekly Targets ({initialTargets.length})
          </button>
        </div>

        {(activeTab === "pipeline" ||
          activeTab === "placements" ||
          activeTab === "targets") && (
          <LeadershipPipelineTabs
            tab={activeTab}
            adminEmails={adminSummaries.map((a) => a.email)}
            adminProfiles={adminProfiles}
            drives={initialDrives}
            selections={initialSelections}
            targets={initialTargets}
            migrationRequired={migrationRequired}
            onAdminProfilesChange={setAdminProfiles}
          />
        )}

        {/* TAB 1: COMPANIES BY ADMIN */}
        {activeTab === "companies" && (
          <div className="space-y-5">
            {/* Coordinator Filter Chips & Controls */}
            <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <Filter className="h-4 w-4 text-[#d7201c]" />
                  Filter by Placement Officer &amp; Sort Drives
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={companyQuery}
                      onChange={(e) => setCompanyQuery(e.target.value)}
                      placeholder="Search company, role, officer..."
                      className="rounded-xl border border-slate-200 bg-[#fdfeff] pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#2f228c] focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label="Filter by Placement Officer"
                    value={adminFilter}
                    onChange={(e) => setAdminFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-[#fdfeff] px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#2f228c] focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">
                      All Placement Officers ({initialCompanies.length})
                    </option>
                    {adminSummaries.map((admin) => (
                      <option key={admin.email} value={admin.email}>
                        {admin.email} ({admin.companyCount})
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by drive status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-[#fdfeff] px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#2f228c] focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Drive Statuses</option>
                    {PLACEMENT_DRIVE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <CompanySortSelect
                    value={companySortBy}
                    onChange={setCompanySortBy}
                  />
                </div>
              </div>

              {/* Quick clickable Admin pills */}
              {adminSummaries.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setAdminFilter("ALL")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                      adminFilter === "ALL"
                        ? "border-[#2f228c] bg-[#2f228c] text-[#fdfeff]"
                        : "border-slate-200 bg-[#fdfeff] text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    All Placement Officers ({initialCompanies.length})
                  </button>
                  {adminSummaries.map((admin) => {
                    const active = adminFilter === admin.email;
                    return (
                      <button
                        key={admin.email}
                        type="button"
                        onClick={() =>
                          setAdminFilter(active ? "ALL" : admin.email)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "border-[#d7201c] bg-[#d7201c] text-[#fdfeff]"
                            : "border-slate-200 bg-[#fdfeff] text-slate-700 hover:border-[#2f228c]/40"
                        }`}
                      >
                        <span>{admin.email}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-[#2f228c]/10 text-[#2f228c]"
                          }`}
                        >
                          {admin.companyCount} posted &bull;{" "}
                          {admin.interestedTotal} applied
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Company List + Details */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-2.5">
                {filteredAndSortedCompanies.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-[#fdfeff] p-8 text-center text-sm text-slate-500">
                    No companies match your selected Placement Officer/filter.
                  </div>
                ) : (
                  filteredAndSortedCompanies.map((company) => {
                    const stats = countsByCompany.get(company.id);
                    const interestedCount = stats?.interested.length ?? 0;
                    const notInterestedCount = stats?.notInterestedCount ?? 0;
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

                        <div className="mt-2.5 text-[11px] font-medium text-[#d7201c] truncate">
                          Posted by: {company.created_by}
                        </div>

                        <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                          <span className="font-semibold text-emerald-700">
                            {interestedCount} Applied
                          </span>
                          <span className="text-slate-500">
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
                  })
                )}
              </div>

              <div className="lg:col-span-8">
                {selectedCompany ? (
                  <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-6 shadow-sm space-y-6">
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

                        <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#d7201c]/[0.08] px-2 py-0.5 font-semibold text-[#d7201c]">
                            Posted by: {selectedCompany.created_by}
                          </span>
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
                            Emailed to {selectedCompany.email_sent_count}{" "}
                            students
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={selectedInterestedStudents.length === 0}
                        onClick={() =>
                          downloadInterestedStudentsPdf(
                            selectedCompany,
                            selectedInterestedStudents,
                            window.location.origin
                          )
                        }
                        className="inline-flex items-center gap-2 rounded-xl bg-[#2f228c] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#fdfeff] shadow-sm hover:bg-[#23186d] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                        Download Applied List (PDF)
                      </button>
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
                            Special Document Requests ({selectedCompany.special_attachments.length})
                          </p>
                          <div className="space-y-1.5 text-xs">
                            {selectedCompany.special_attachments.map((att) => (
                              <div
                                key={att.id}
                                className="rounded-lg border border-amber-100 bg-white/80 p-2.5"
                              >
                                <span className="font-semibold text-slate-900">
                                  {att.label || "Special Requirement"}:
                                </span>{" "}
                                <span className="text-slate-700">{att.value}</span>
                                {att.file_url && (
                                  <a
                                    href={att.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-2 inline-flex items-center gap-1 font-semibold text-[#2f228c] hover:underline"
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

                    <div>
                      <h3 className="mb-3 text-base font-bold text-[#18162b]">
                        Applied Students ({selectedInterestedStudents.length})
                      </h3>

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
                                <th className="px-3 py-2.5 font-semibold">#</th>
                                <th className="px-3 py-2.5 font-semibold">
                                  Name &amp; Email
                                </th>
                                <th className="px-3 py-2.5 font-semibold">
                                  Course / Year
                                </th>
                                <th className="px-3 py-2.5 font-semibold">
                                  10th / 12th
                                </th>
                                <th className="px-3 py-2.5 font-semibold">
                                  Past Sem Scores
                                </th>
                                <th className="px-3 py-2.5 font-semibold">
                                  Total Applied Drives
                                </th>
                                <th className="px-3 py-2.5 font-semibold">
                                  CV
                                </th>
                                <th className="px-3 py-2.5 font-semibold">
                                  Special Docs
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-[#fdfeff]">
                              {selectedInterestedStudents.map((s, idx) => {
                                const count =
                                  interestedCompaniesByStudent.get(s.id)
                                    ?.length ?? 0;
                                return (
                                  <tr
                                    key={s.id}
                                    className="hover:bg-slate-50/70"
                                  >
                                    <td className="px-3 py-3 text-slate-500">
                                      {idx + 1}
                                    </td>
                                    <td className="px-3 py-3">
                                      <div className="font-semibold text-slate-900">
                                        {s.full_name}
                                      </div>
                                      <div className="text-slate-500">
                                        {s.email}
                                      </div>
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
                                    </td>
                                    <td className="px-3 py-3 max-w-[190px] text-slate-700">
                                      {formatSemesterScores(
                                        s.semester_scores,
                                        s.score_type
                                      )}
                                    </td>
                                    <td className="px-3 py-3 whitespace-nowrap">
                                      <span className="rounded-full bg-[#2f228c]/10 px-2.5 py-0.5 font-semibold text-[#2f228c]">
                                        {count}{" "}
                                        {count === 1 ? "Company" : "Companies"}
                                      </span>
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
                                        <span className="text-slate-400">
                                          None
                                        </span>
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
                                            <span className="text-slate-400">
                                              —
                                            </span>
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
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-[#fdfeff] p-12 text-center text-sm text-slate-500">
                    Select a company drive on the left to inspect its details
                    and interested students.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: STUDENT INTEREST TRACKER */}
        {activeTab === "students" && (
          <UnifiedStudentDirectory
            students={initialStudents}
            preRegisteredStudents={initialPreRegistered}
            companies={initialCompanies}
            responses={initialResponses}
            placements={initialPlacements}
            adminProfiles={adminProfiles}
            canEditSelections={false}
          />
        )}

        {false && (
          <div className="rounded-2xl border border-slate-200 bg-[#fdfeff] p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#18162b]">
                  Student Interest Tracker
                </h2>
                <p className="text-xs text-slate-500">
                  See how many companies each student is interested in, which
                  companies they selected, and who posted each drive.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Search student or company..."
                    className="rounded-xl border border-slate-300 pl-8 pr-3 py-2 text-xs text-slate-900 focus:border-[#2f228c] focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Filter by course"
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-[#fdfeff] px-3 py-2 text-xs text-slate-700"
                >
                  <option value="ALL">All Courses</option>
                  {COURSES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by year"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-[#fdfeff] px-3 py-2 text-xs text-slate-700"
                >
                  <option value="ALL">All Years</option>
                  {[1, 2, 3, 4].map((yr) => (
                    <option key={yr} value={String(yr)}>
                      Year {yr}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by interest count"
                  value={interestFilter}
                  onChange={(e) =>
                    setInterestFilter(
                      e.target.value as "ALL" | "ONE_PLUS" | "TWO_PLUS" | "ZERO"
                    )
                  }
                  className="rounded-xl border border-slate-300 bg-[#fdfeff] px-3 py-2 text-xs text-slate-700"
                >
                  <option value="ALL">All Students</option>
                  <option value="ONE_PLUS">1+ Companies</option>
                  <option value="TWO_PLUS">2+ Companies</option>
                  <option value="ZERO">0 Companies</option>
                </select>

                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#fdfeff] px-2.5 py-1.5">
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <select
                    aria-label="Sort students"
                    value={studentSortBy}
                    onChange={(e) =>
                      setStudentSortBy(e.target.value as StudentSortOption)
                    }
                    className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="interest_desc">
                      Interested Count: High to Low
                    </option>
                    <option value="interest_asc">
                      Interested Count: Low to High
                    </option>
                    <option value="name_asc">Name: A to Z</option>
                  </select>
                </div>
              </div>
            </div>

            {filteredAndSortedStudents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                No matching students found.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">#</th>
                      <th className="px-3 py-2.5 font-semibold">Student</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Course &amp; Year
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Academic Scores
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Interested Count
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Interested Companies
                      </th>
                      <th className="px-3 py-2.5 font-semibold">CV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-[#fdfeff]">
                    {filteredAndSortedStudents.map(
                      ({ student: s, interestedCompanies }, idx) => {
                        const { average } = calculateAverageScore(
                          s.semester_scores,
                          s.score_type
                        );
                        return (
                          <tr key={s.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-3 text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-semibold text-slate-900">
                                {s.full_name || "Unnamed"}
                              </div>
                              <div className="text-slate-500">{s.email}</div>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div className="font-medium text-slate-800">
                                {s.course} ({s.branch || "—"})
                              </div>
                              <div className="text-slate-500">
                                Yr {s.current_year} / Sem {s.current_semester}
                              </div>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div>
                                10th: {s.tenth_percentage}% | 12th:{" "}
                                {s.twelfth_percentage}%
                              </div>
                              <div className="text-slate-500">
                                Sem Avg:{" "}
                                {average !== null
                                  ? `${average}${
                                      s.score_type === "PERCENTAGE"
                                        ? "%"
                                        : " CGPA"
                                    }`
                                  : "N/A"}
                              </div>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${
                                  interestedCompanies.length > 0
                                    ? "bg-[#2f228c]/10 text-[#2f228c]"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {interestedCompanies.length}{" "}
                                {interestedCompanies.length === 1
                                  ? "Company"
                                  : "Companies"}
                              </span>
                            </td>
                            <td className="px-3 py-3 max-w-[340px]">
                              {interestedCompanies.length === 0 ? (
                                <span className="text-slate-400">
                                  No companies selected yet
                                </span>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {interestedCompanies.map((c) => (
                                    <button
                                      key={c.id}
                                      type="button"
                                      title={`Role: ${c.role} | Posted by: ${c.created_by}`}
                                      onClick={() => {
                                        setSelectedCompanyId(c.id);
                                        setActiveTab("companies");
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#2f228c]/20 bg-[#2f228c]/[0.05] px-2 py-1 text-[11px] font-semibold text-[#2f228c] hover:bg-[#2f228c] hover:text-[#fdfeff] transition-colors cursor-pointer"
                                    >
                                      <span>{c.name}</span>
                                      <span className="opacity-75">
                                        ({c.package_ctc})
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              {s.resume_path ? (
                                <a
                                  href={`/api/resumes/${s.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[#2f228c] hover:underline"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  Open CV
                                </a>
                              ) : (
                                <span className="text-slate-400">None</span>
                              )}
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
