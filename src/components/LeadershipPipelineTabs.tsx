"use client";

import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Briefcase,
  Download,
  FilterX,
  Loader2,
  Save,
  Search,
  Target,
  UserCog,
} from "lucide-react";
import { PLACEMENT_DRIVE_STATUSES } from "@/lib/constants";
import { exportPlacementWorkbook } from "@/lib/placementExcel";
import type {
  AdminProfile,
  PlacementDrive,
  PlacementSelection,
  WeeklyTarget,
} from "@/lib/types";

interface LeadershipPipelineTabsProps {
  tab: "pipeline" | "placements" | "targets";
  adminEmails: string[];
  adminProfiles: AdminProfile[];
  drives: PlacementDrive[];
  selections: PlacementSelection[];
  targets: WeeklyTarget[];
  migrationRequired?: boolean;
  onAdminProfilesChange: (next: AdminProfile[]) => void;
}

export function LeadershipPipelineTabs({
  tab,
  adminEmails,
  adminProfiles,
  drives,
  selections,
  targets,
  migrationRequired = false,
  onAdminProfilesChange,
}: LeadershipPipelineTabsProps) {
  const [showNameMapper, setShowNameMapper] = useState(false);
  const [mapEmail, setMapEmail] = useState(adminEmails[0] ?? "");
  const [mapName, setMapName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const profileMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of adminProfiles) {
      m.set(p.email.toLowerCase(), p.display_name);
    }
    return m;
  }, [adminProfiles]);

  const resolveMemberLabel = useCallback(
    (email: string, fallbackName: string): string => {
      return profileMap.get(email.toLowerCase()) || fallbackName || email;
    },
    [profileMap]
  );

  async function saveAdminName(e: React.FormEvent) {
    e.preventDefault();
    if (!mapEmail.trim() || !mapName.trim()) return;
    setSavingName(true);
    try {
      const res = await fetch("/api/admin/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: mapEmail.trim(),
          display_name: mapName.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.profile) {
        const rest = adminProfiles.filter(
          (p) => p.email.toLowerCase() !== mapEmail.trim().toLowerCase()
        );
        onAdminProfilesChange([...rest, data.profile]);
        setMapName("");
      }
    } finally {
      setSavingName(false);
    }
  }

  // ============================================================================
  // TAB A: PIPELINE DRIVES (Placements-IcfaiTech) — Every Possible Filter
  // ============================================================================
  const [pSearch, setPSearch] = useState("");
  const [pMember, setPMember] = useState("ALL");
  const [pCategory, setPCategory] = useState("ALL");
  const [pJobTitle, setPJobTitle] = useState("ALL");
  const [pEligibilityCourse, setPEligibilityCourse] = useState("ALL");
  const [pPackageQuery, setPPackageQuery] = useState("");
  const [pDriveMonth, setPDriveMonth] = useState("ALL");
  const [pDateFrom, setPDateFrom] = useState("");
  const [pDateTo, setPDateTo] = useState("");
  const [pDriveStatus, setPDriveStatus] = useState<string>("ALL");
  const [pRemarksFilter, setPRemarksFilter] = useState<
    "ALL" | "WITH_REMARKS" | "NO_REMARKS"
  >("ALL");
  const [pNameSort, setPNameSort] = useState<"none" | "asc" | "desc">("none");
  const [pSort, setPSort] = useState<
    "date_desc" | "date_asc" | "company_asc"
  >("date_desc");

  const driveMembers = useMemo(() => {
    const s = new Set<string>();
    for (const d of drives) {
      s.add(resolveMemberLabel(d.admin_email, d.team_member_name));
    }
    return Array.from(s).sort();
  }, [drives, resolveMemberLabel]);

  const driveJobTitles = useMemo(() => {
    const s = new Set<string>();
    for (const d of drives) {
      if (d.job_title.trim()) s.add(d.job_title.trim());
    }
    return Array.from(s).sort();
  }, [drives]);

  const driveMonths = useMemo(() => {
    const s = new Set<string>();
    for (const d of drives) {
      if (d.drive_date && d.drive_date.length >= 7) {
        s.add(d.drive_date.slice(0, 7));
      }
    }
    return Array.from(s).sort().reverse();
  }, [drives]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const filteredDrives = useMemo(() => {
    const q = pSearch.trim().toLowerCase();
    const pkgQ = pPackageQuery.trim().toLowerCase();
    const list = drives.filter((d) => {
      const memberLabel = resolveMemberLabel(d.admin_email, d.team_member_name);
      if (pMember !== "ALL" && memberLabel !== pMember) return false;
      if (pCategory !== "ALL" && d.category !== pCategory) return false;
      if (pJobTitle !== "ALL" && d.job_title.trim() !== pJobTitle) return false;
      if (
        pEligibilityCourse !== "ALL" &&
        !d.eligibility.toLowerCase().includes(pEligibilityCourse.toLowerCase())
      ) {
        return false;
      }
      if (pkgQ && !d.company_package.toLowerCase().includes(pkgQ)) {
        return false;
      }
      if (pDriveMonth !== "ALL") {
        if (!d.drive_date || !d.drive_date.startsWith(pDriveMonth)) return false;
      }
      if (pDateFrom && (!d.drive_date || d.drive_date < pDateFrom)) {
        return false;
      }
      if (pDateTo && (!d.drive_date || d.drive_date > pDateTo)) {
        return false;
      }
      const inferredStatus =
        d.drive_status ||
        (!d.drive_date
          ? "Registration Open"
          : d.drive_date < todayIso
          ? "Drive Completed"
          : "Registration Open");
      if (pDriveStatus !== "ALL" && inferredStatus !== pDriveStatus) {
        return false;
      }
      if (pRemarksFilter === "WITH_REMARKS" && !d.remarks.trim()) return false;
      if (pRemarksFilter === "NO_REMARKS" && d.remarks.trim()) return false;
      if (q) {
        const hay = `${memberLabel} ${d.admin_email} ${d.company_generated} ${d.category} ${d.job_title} ${d.eligibility} ${d.company_package} ${d.remarks}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (pNameSort === "asc") {
        return resolveMemberLabel(a.admin_email, a.team_member_name).localeCompare(
          resolveMemberLabel(b.admin_email, b.team_member_name)
        );
      }
      if (pNameSort === "desc") {
        return resolveMemberLabel(b.admin_email, b.team_member_name).localeCompare(
          resolveMemberLabel(a.admin_email, a.team_member_name)
        );
      }
      if (pSort === "company_asc") {
        return a.company_generated.localeCompare(b.company_generated);
      }
      const da = a.drive_date ?? "";
      const db = b.drive_date ?? "";
      if (pSort === "date_asc") return da.localeCompare(db);
      return db.localeCompare(da);
    });
    return list;
  }, [
    drives,
    resolveMemberLabel,
    pSearch,
    pMember,
    pCategory,
    pJobTitle,
    pEligibilityCourse,
    pPackageQuery,
    pDriveMonth,
    pDateFrom,
    pDateTo,
    pDriveStatus,
    pRemarksFilter,
    pNameSort,
    pSort,
    todayIso,
  ]);

  function resetPipelineFilters() {
    setPSearch("");
    setPMember("ALL");
    setPCategory("ALL");
    setPJobTitle("ALL");
    setPEligibilityCourse("ALL");
    setPPackageQuery("");
    setPDriveMonth("ALL");
    setPDateFrom("");
    setPDateTo("");
    setPDriveStatus("ALL");
    setPRemarksFilter("ALL");
    setPNameSort("none");
    setPSort("date_desc");
  }

  // ============================================================================
  // TAB B: NO. OF PLACEMENTS (Selections) — Every Possible Filter + Rollup
  // ============================================================================
  const [sViewMode, setSViewMode] = useState<"detailed" | "admin_rollup">(
    "detailed"
  );
  const [sSearch, setSSearch] = useState("");
  const [sMember, setSMember] = useState("ALL");
  const [sCompany, setSCompany] = useState("ALL");
  const [sCourseFilter, setSCourseFilter] = useState("ALL");
  const [sTechFilter, setSTechFilter] = useState<"ALL" | "HAS_TECH" | "ZERO_TECH">(
    "ALL"
  );
  const [sMinTotal, setSMinTotal] = useState<"0" | "1" | "5" | "10">("0");
  const [sMonth, setSMonth] = useState("ALL");
  const [sDateFrom, setSDateFrom] = useState("");
  const [sDateTo, setSDateTo] = useState("");
  const [sSort, setSSort] = useState<
    "total_desc" | "tech_desc" | "date_desc"
  >("total_desc");
  const [sNameSort, setSNameSort] = useState<"none" | "asc" | "desc">("none");

  const selMembers = useMemo(() => {
    const s = new Set<string>();
    for (const r of selections) {
      s.add(resolveMemberLabel(r.admin_email, r.team_member_name));
    }
    return Array.from(s).sort();
  }, [selections, resolveMemberLabel]);

  const selCompanies = useMemo(() => {
    const s = new Set<string>();
    for (const r of selections) {
      if (r.company_name.trim()) s.add(r.company_name.trim());
    }
    return Array.from(s).sort();
  }, [selections]);

  const selMonths = useMemo(() => {
    const s = new Set<string>();
    for (const r of selections) {
      if (r.drive_date && r.drive_date.length >= 7) {
        s.add(r.drive_date.slice(0, 7));
      }
    }
    return Array.from(s).sort().reverse();
  }, [selections]);

  const filteredSelections = useMemo(() => {
    const q = sSearch.trim().toLowerCase();
    const minT = Number(sMinTotal);
    const list = selections.filter((r) => {
      const memberLabel = resolveMemberLabel(r.admin_email, r.team_member_name);
      if (sMember !== "ALL" && memberLabel !== sMember) return false;
      if (sCompany !== "ALL" && r.company_name.trim() !== sCompany) return false;
      if (sCourseFilter === "BCA" && r.bca_selections <= 0) return false;
      if (sCourseFilter === "MCA" && r.mca_selections <= 0) return false;
      if (sCourseFilter === "BTECH" && r.btech_selections <= 0) return false;
      if (sCourseFilter === "B.Sc.(H)" && r.bsc_h_selections <= 0) return false;
      if (sCourseFilter === "B.Sc.(FS)" && r.bsc_fs_selections <= 0) return false;
      if (
        sCourseFilter === "Diploma (ME&EHV)" &&
        r.diploma_me_ehv_selections <= 0
      ) {
        return false;
      }
      if (sTechFilter === "HAS_TECH" && r.tech_core_selections <= 0) return false;
      if (sTechFilter === "ZERO_TECH" && r.tech_core_selections > 0) return false;
      if (r.total_selections < minT) return false;
      if (sMonth !== "ALL" && (!r.drive_date || !r.drive_date.startsWith(sMonth))) {
        return false;
      }
      if (sDateFrom && (!r.drive_date || r.drive_date < sDateFrom)) return false;
      if (sDateTo && (!r.drive_date || r.drive_date > sDateTo)) return false;
      if (q) {
        const hay = `${memberLabel} ${r.admin_email} ${r.company_name} ${r.remarks}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sNameSort === "asc") {
        return resolveMemberLabel(a.admin_email, a.team_member_name).localeCompare(
          resolveMemberLabel(b.admin_email, b.team_member_name)
        );
      }
      if (sNameSort === "desc") {
        return resolveMemberLabel(b.admin_email, b.team_member_name).localeCompare(
          resolveMemberLabel(a.admin_email, a.team_member_name)
        );
      }
      if (sSort === "tech_desc") {
        return b.tech_core_selections - a.tech_core_selections;
      }
      if (sSort === "date_desc") {
        return (b.drive_date ?? "").localeCompare(a.drive_date ?? "");
      }
      return b.total_selections - a.total_selections;
    });
    return list;
  }, [
    selections,
    resolveMemberLabel,
    sSearch,
    sMember,
    sCompany,
    sCourseFilter,
    sTechFilter,
    sMinTotal,
    sMonth,
    sDateFrom,
    sDateTo,
    sNameSort,
    sSort,
  ]);

  const adminRollupRows = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        entries: number;
        total: number;
        tech: number;
        bca: number;
        mca: number;
        btech: number;
        bscH: number;
        bscFs: number;
        dip: number;
      }
    >();
    for (const r of filteredSelections) {
      const name = resolveMemberLabel(r.admin_email, r.team_member_name);
      const cur = map.get(name) ?? {
        name,
        entries: 0,
        total: 0,
        tech: 0,
        bca: 0,
        mca: 0,
        btech: 0,
        bscH: 0,
        bscFs: 0,
        dip: 0,
      };
      cur.entries += 1;
      cur.total += r.total_selections;
      cur.tech += r.tech_core_selections;
      cur.bca += r.bca_selections;
      cur.mca += r.mca_selections;
      cur.btech += r.btech_selections;
      cur.bscH += r.bsc_h_selections;
      cur.bscFs += r.bsc_fs_selections;
      cur.dip += r.diploma_me_ehv_selections;
      map.set(name, cur);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (sNameSort === "asc") return a.name.localeCompare(b.name);
      if (sNameSort === "desc") return b.name.localeCompare(a.name);
      return b.total - a.total;
    });
  }, [filteredSelections, resolveMemberLabel, sNameSort]);

  const selectionGrandTotal = useMemo(() => {
    return filteredSelections.reduce(
      (acc, r) => ({
        total: acc.total + r.total_selections,
        tech: acc.tech + r.tech_core_selections,
        bca: acc.bca + r.bca_selections,
        mca: acc.mca + r.mca_selections,
        btech: acc.btech + r.btech_selections,
        bscH: acc.bscH + r.bsc_h_selections,
        bscFs: acc.bscFs + r.bsc_fs_selections,
        dip: acc.dip + r.diploma_me_ehv_selections,
      }),
      { total: 0, tech: 0, bca: 0, mca: 0, btech: 0, bscH: 0, bscFs: 0, dip: 0 }
    );
  }, [filteredSelections]);

  function resetSelectionFilters() {
    setSSearch("");
    setSMember("ALL");
    setSCompany("ALL");
    setSCourseFilter("ALL");
    setSTechFilter("ALL");
    setSMinTotal("0");
    setSMonth("ALL");
    setSDateFrom("");
    setSDateTo("");
    setSNameSort("none");
    setSSort("total_desc");
  }

  // ============================================================================
  // TAB C: WEEKLY TARGETS — Every Possible Filter
  // ============================================================================
  const [tSearch, setTSearch] = useState("");
  const [tMember, setTMember] = useState("ALL");
  const [tWeekFilter, setTWeekFilter] = useState("ALL");
  const [tStatusFilter, setTStatusFilter] = useState("ALL");
  const [tAchievementFilter, setTAchievementFilter] = useState<
    "ALL" | "MET" | "UNDER"
  >("ALL");
  const [tSort, setTSort] = useState<
    "week_asc" | "target_desc" | "achieved_desc" | "status_asc"
  >("week_asc");
  const [tNameSort, setTNameSort] = useState<"none" | "asc" | "desc">("none");

  const targetMembers = useMemo(() => {
    const s = new Set<string>();
    for (const t of targets) {
      s.add(resolveMemberLabel(t.admin_email, t.team_member_name));
    }
    return Array.from(s).sort();
  }, [targets, resolveMemberLabel]);

  const targetWeeks = useMemo(() => {
    const s = new Set<string>();
    for (const t of targets) {
      if (t.week_label.trim()) s.add(t.week_label.trim());
    }
    return Array.from(s).sort();
  }, [targets]);

  const filteredTargets = useMemo(() => {
    const q = tSearch.trim().toLowerCase();
    const list = targets.filter((t) => {
      const memberLabel = resolveMemberLabel(t.admin_email, t.team_member_name);
      if (tMember !== "ALL" && memberLabel !== tMember) return false;
      if (tWeekFilter !== "ALL" && t.week_label.trim() !== tWeekFilter) {
        return false;
      }
      if (tStatusFilter !== "ALL" && t.status !== tStatusFilter) return false;
      if (tAchievementFilter === "MET") {
        if (
          t.status !== "Achieved" &&
          (t.target_count === null || t.achieved_count < t.target_count)
        ) {
          return false;
        }
      }
      if (tAchievementFilter === "UNDER") {
        if (
          t.status === "Achieved" ||
          (t.target_count !== null && t.achieved_count >= t.target_count)
        ) {
          return false;
        }
      }
      if (q) {
        const hay = `${memberLabel} ${t.admin_email} ${t.week_label} ${t.target_description} ${t.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (tNameSort === "asc") {
        return resolveMemberLabel(a.admin_email, a.team_member_name).localeCompare(
          resolveMemberLabel(b.admin_email, b.team_member_name)
        );
      }
      if (tNameSort === "desc") {
        return resolveMemberLabel(b.admin_email, b.team_member_name).localeCompare(
          resolveMemberLabel(a.admin_email, a.team_member_name)
        );
      }
      if (tSort === "target_desc") {
        return (b.target_count ?? 0) - (a.target_count ?? 0);
      }
      if (tSort === "achieved_desc") {
        return b.achieved_count - a.achieved_count;
      }
      if (tSort === "status_asc") {
        return a.status.localeCompare(b.status);
      }
      return a.week_label.localeCompare(b.week_label);
    });
    return list;
  }, [
    targets,
    resolveMemberLabel,
    tSearch,
    tMember,
    tWeekFilter,
    tStatusFilter,
    tAchievementFilter,
    tNameSort,
    tSort,
  ]);

  function resetTargetFilters() {
    setTSearch("");
    setTMember("ALL");
    setTWeekFilter("ALL");
    setTStatusFilter("ALL");
    setTAchievementFilter("ALL");
    setTNameSort("none");
    setTSort("week_asc");
  }

  return (
    <div className="space-y-5">
      {migrationRequired && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Supabase Migration Required</p>
            <p className="mt-0.5 text-xs text-amber-800">
              Run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                supabase/migration_pipeline_targets.sql
              </code>{" "}
              in Supabase SQL Editor to enable the 3 Placement Officer tables.
            </p>
          </div>
        </div>
      )}

      {/* Top Actions Bar: Admin Name Mapper + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNameMapper((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <UserCog className="h-3.5 w-3.5 text-blue-600" />
            Map Placement Officer Display Names ({adminProfiles.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            exportPlacementWorkbook({
              drives: filteredDrives,
              selections: filteredSelections,
              targets: filteredTargets,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
        >
          <Download className="h-3.5 w-3.5" />
          Export Filtered 3-Sheet Excel
        </button>
      </div>

      {showNameMapper && (
        <form
          onSubmit={saveAdminName}
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4"
        >
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Placement Officer Email
            </label>
            <input
              type="email"
              required
              list="admin-email-suggestions"
              value={mapEmail}
              onChange={(e) => setMapEmail(e.target.value)}
              placeholder="amit.singh@iujaipur.edu.in"
              className="w-64 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            />
            <datalist id="admin-email-suggestions">
              {adminEmails.map((em) => (
                <option key={em} value={em} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Display Name
            </label>
            <input
              type="text"
              required
              value={mapName}
              onChange={(e) => setMapName(e.target.value)}
              placeholder="e.g. Mr. Amit Singh"
              className="w-56 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={savingName}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            {savingName ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Mapping
          </button>
        </form>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: PIPELINE DRIVES (Placements-IcfaiTech) */}
      {/* ===================================================================== */}
      {tab === "pipeline" && (
        <div className="space-y-4">
          {/* Comprehensive Filters Panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Briefcase className="h-4 w-4 text-blue-600" />
                Placements-IcfaiTech Filters ({filteredDrives.length} of{" "}
                {drives.length})
              </h3>
              <button
                type="button"
                onClick={resetPipelineFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-600"
              >
                <FilterX className="h-3.5 w-3.5" />
                Reset All Filters
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              <div className="relative xl:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={pSearch}
                  onChange={(e) => setPSearch(e.target.value)}
                  placeholder="Search company, role, eligibility, remarks, member..."
                  className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={pMember}
                onChange={(e) => setPMember(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Placement Officers</option>
                {driveMembers.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Categories (Tech / Non-tech)</option>
                <option value="Technical">Technical</option>
                <option value="Non-tech">Non-tech</option>
                <option value="Both">Both</option>
              </select>

              <select
                value={pJobTitle}
                onChange={(e) => setPJobTitle(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Job Titles</option>
                {driveJobTitles.map((jt) => (
                  <option key={jt} value={jt}>
                    {jt}
                  </option>
                ))}
              </select>

              <select
                value={pEligibilityCourse}
                onChange={(e) => setPEligibilityCourse(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Eligibility Courses</option>
                {["B.Tech", "BCA", "MCA", "B.Sc", "Diploma", "MBA", "BBA", "M.Tech"].map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>

              <input
                type="text"
                value={pPackageQuery}
                onChange={(e) => setPPackageQuery(e.target.value)}
                placeholder="Filter Package (e.g. 6 LPA)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              />

              <select
                value={pDriveMonth}
                onChange={(e) => setPDriveMonth(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Drive Months</option>
                {driveMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={pDateFrom}
                onChange={(e) => setPDateFrom(e.target.value)}
                title="Drive Date From"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <input
                type="date"
                value={pDateTo}
                onChange={(e) => setPDateTo(e.target.value)}
                title="Drive Date To"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <select
                value={pDriveStatus}
                onChange={(e) => setPDriveStatus(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Drive Statuses</option>
                {PLACEMENT_DRIVE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={pRemarksFilter}
                onChange={(e) =>
                  setPRemarksFilter(
                    e.target.value as "ALL" | "WITH_REMARKS" | "NO_REMARKS"
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Remarks</option>
                <option value="WITH_REMARKS">Has Remarks</option>
                <option value="NO_REMARKS">No Remarks</option>
              </select>

              <select
                value={pSort}
                onChange={(e) => {
                  setPNameSort("none");
                  setPSort(
                    e.target.value as "date_desc" | "date_asc" | "company_asc"
                  );
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="date_desc">Sort: Drive Date (Newest)</option>
                <option value="date_asc">Sort: Drive Date (Oldest)</option>
                <option value="company_asc">Sort: Company (A–Z)</option>
              </select>
            </div>
          </div>

          {/* Pipeline Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-3">S.No.</th>
                  <th className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <span>Placement Officer Name</span>
                      <select
                        aria-label="Sort by placement officer name"
                        value={pNameSort}
                        onChange={(e) =>
                          setPNameSort(e.target.value as "none" | "asc" | "desc")
                        }
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold normal-case text-slate-700"
                      >
                        <option value="none">Default</option>
                        <option value="asc">A → Z</option>
                        <option value="desc">Z → A</option>
                      </select>
                    </div>
                  </th>
                  <th className="px-3 py-3">Company Generated</th>
                  <th className="px-3 py-3">Technical / Non-tech</th>
                  <th className="px-3 py-3">Job Title</th>
                  <th className="px-3 py-3">Eligibility</th>
                  <th className="px-3 py-3">Company Package</th>
                  <th className="px-3 py-3">Date of Placement Drive</th>
                  <th className="px-3 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDrives.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      No pipeline drives match your active filters.
                    </td>
                  </tr>
                ) : (
                  filteredDrives.map((d, idx) => (
                    <tr key={d.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        {resolveMemberLabel(d.admin_email, d.team_member_name)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {d.company_generated}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            d.category === "Technical"
                              ? "bg-blue-50 text-blue-700"
                              : d.category === "Non-tech"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-purple-50 text-purple-700"
                          }`}
                        >
                          {d.category}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {d.job_title || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {d.eligibility || "—"}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">
                        {d.company_package || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {d.drive_date || "TBD"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {d.remarks || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: NO. OF PLACEMENTS (Selections & Coursewise Breakdown) */}
      {/* ===================================================================== */}
      {tab === "placements" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Award className="h-4 w-4 text-blue-600" />
                  No. of Placements Filters ({filteredSelections.length} entries)
                </h3>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSViewMode("detailed")}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      sViewMode === "detailed"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600"
                    }`}
                  >
                    Detailed Entries
                  </button>
                  <button
                    type="button"
                    onClick={() => setSViewMode("admin_rollup")}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      sViewMode === "admin_rollup"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600"
                    }`}
                  >
                    Placement Officer Rollup
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={resetSelectionFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-600"
              >
                <FilterX className="h-3.5 w-3.5" />
                Reset All Filters
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={sSearch}
                  onChange={(e) => setSSearch(e.target.value)}
                  placeholder="Search member, company, remarks..."
                  className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={sMember}
                onChange={(e) => setSMember(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Placement Officers</option>
                {selMembers.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={sCompany}
                onChange={(e) => setSCompany(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Companies</option>
                {selCompanies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={sCourseFilter}
                onChange={(e) => setSCourseFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Courses (&gt; 0)</option>
                <option value="BCA">BCA (&gt; 0)</option>
                <option value="MCA">MCA (&gt; 0)</option>
                <option value="BTECH">BTECH (&gt; 0)</option>
                <option value="B.Sc.(H)">B.Sc.(H) (&gt; 0)</option>
                <option value="B.Sc.(FS)">B.Sc.(FS) (&gt; 0)</option>
                <option value="Diploma (ME&EHV)">
                  Diploma (ME&amp;EHV) (&gt; 0)
                </option>
              </select>

              <select
                value={sTechFilter}
                onChange={(e) =>
                  setSTechFilter(
                    e.target.value as "ALL" | "HAS_TECH" | "ZERO_TECH"
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">Tech/Core Domain: All</option>
                <option value="HAS_TECH">Has Tech/Core Selections (&gt; 0)</option>
                <option value="ZERO_TECH">Zero Tech/Core Selections</option>
              </select>

              <select
                value={sMinTotal}
                onChange={(e) =>
                  setSMinTotal(e.target.value as "0" | "1" | "5" | "10")
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="0">Min Selections: Any</option>
                <option value="1">Selections &ge; 1</option>
                <option value="5">Selections &ge; 5</option>
                <option value="10">Selections &ge; 10</option>
              </select>

              <select
                value={sMonth}
                onChange={(e) => setSMonth(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Drive Months</option>
                {selMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={sDateFrom}
                onChange={(e) => setSDateFrom(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <input
                type="date"
                value={sDateTo}
                onChange={(e) => setSDateTo(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <select
                value={sSort}
                onChange={(e) => {
                  setSNameSort("none");
                  setSSort(
                    e.target.value as "total_desc" | "tech_desc" | "date_desc"
                  );
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="total_desc">Sort: Total Selections (High→Low)</option>
                <option value="tech_desc">Sort: Tech/Core (High→Low)</option>
                <option value="date_desc">Sort: Drive Date (Newest)</option>
              </select>
            </div>
          </div>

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
                        value={sNameSort}
                        onChange={(e) =>
                          setSNameSort(
                            e.target.value as "none" | "asc" | "desc"
                          )
                        }
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold normal-case text-slate-700"
                      >
                        <option value="none">Default</option>
                        <option value="asc">A → Z</option>
                        <option value="desc">Z → A</option>
                      </select>
                    </div>
                  </th>
                  {sViewMode === "detailed" ? (
                    <>
                      <th className="px-3 py-3">Company</th>
                      <th className="px-3 py-3">Drive Date</th>
                    </>
                  ) : (
                    <th className="px-3 py-3 text-right">Records</th>
                  )}
                  <th className="px-3 py-3 text-right">Selections</th>
                  <th className="px-3 py-3">Course</th>
                  {sViewMode === "detailed" && (
                    <th className="px-3 py-3">Remarks</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sViewMode === "detailed" ? (
                  filteredSelections.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        No placement selection rows match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredSelections.map((r, idx) => {
                      const courseBadges = [
                        { label: "Tech/Core", val: r.tech_core_selections },
                        { label: "BCA", val: r.bca_selections },
                        { label: "MCA", val: r.mca_selections },
                        { label: "BTECH", val: r.btech_selections },
                        { label: "B.Sc.(H)", val: r.bsc_h_selections },
                        { label: "B.Sc.(FS)", val: r.bsc_fs_selections },
                        { label: "Diploma (ME&EHV)", val: r.diploma_me_ehv_selections },
                      ].filter((b) => b.val > 0);
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/80">
                          <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {resolveMemberLabel(r.admin_email, r.team_member_name)}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">
                            {r.company_name || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {r.drive_date || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                            {r.total_selections}
                          </td>
                          <td className="px-3 py-2.5">
                            {courseBadges.length === 0 ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {courseBadges.map((b) => (
                                  <span
                                    key={b.label}
                                    className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                  >
                                    {b.label}: {b.val}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {r.remarks || "—"}
                          </td>
                        </tr>
                      );
                    })
                  )
                ) : adminRollupRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      No Placement Officer selection rollups match your filters.
                    </td>
                  </tr>
                ) : (
                  adminRollupRows.map((row, idx) => {
                    const courseBadges = [
                      { label: "Tech/Core", val: row.tech },
                      { label: "BCA", val: row.bca },
                      { label: "MCA", val: row.mca },
                      { label: "BTECH", val: row.btech },
                      { label: "B.Sc.(H)", val: row.bscH },
                      { label: "B.Sc.(FS)", val: row.bscFs },
                      { label: "Diploma (ME&EHV)", val: row.dip },
                    ].filter((b) => b.val > 0);
                    return (
                      <tr key={row.name} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          {row.name}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600">
                          {row.entries}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                          {row.total}
                        </td>
                        <td className="px-3 py-2.5">
                          {courseBadges.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {courseBadges.map((b) => (
                                <span
                                  key={b.label}
                                  className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  {b.label}: {b.val}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {filteredSelections.length > 0 && (
                <tfoot className="bg-slate-100 font-bold text-slate-900">
                  <tr>
                    <td
                      className="px-3 py-2.5"
                      colSpan={sViewMode === "detailed" ? 4 : 3}
                    >
                      Grand Total
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {selectionGrandTotal.total}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: "Tech/Core", val: selectionGrandTotal.tech },
                          { label: "BCA", val: selectionGrandTotal.bca },
                          { label: "MCA", val: selectionGrandTotal.mca },
                          { label: "BTECH", val: selectionGrandTotal.btech },
                          { label: "B.Sc.(H)", val: selectionGrandTotal.bscH },
                          { label: "B.Sc.(FS)", val: selectionGrandTotal.bscFs },
                          { label: "Diploma (ME&EHV)", val: selectionGrandTotal.dip },
                        ]
                          .filter((b) => b.val > 0)
                          .map((b) => (
                            <span
                              key={b.label}
                              className="inline-block rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-800"
                            >
                              {b.label}: {b.val}
                            </span>
                          ))}
                      </div>
                    </td>
                    {sViewMode === "detailed" && <td />}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: WEEKLY TARGETS */}
      {/* ===================================================================== */}
      {tab === "targets" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Target className="h-4 w-4 text-blue-600" />
                Weekly Target Filters ({filteredTargets.length} of {targets.length})
              </h3>
              <button
                type="button"
                onClick={resetTargetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-600"
              >
                <FilterX className="h-3.5 w-3.5" />
                Reset All Filters
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={tSearch}
                  onChange={(e) => setTSearch(e.target.value)}
                  placeholder="Search member, week, target..."
                  className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={tMember}
                onChange={(e) => setTMember(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Placement Officers</option>
                {targetMembers.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={tWeekFilter}
                onChange={(e) => setTWeekFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Weeks</option>
                {targetWeeks.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>

              <select
                value={tStatusFilter}
                onChange={(e) => setTStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Achieved">Achieved</option>
                <option value="Missed">Missed</option>
              </select>

              <select
                value={tAchievementFilter}
                onChange={(e) =>
                  setTAchievementFilter(
                    e.target.value as "ALL" | "MET" | "UNDER"
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="ALL">Achievement: All</option>
                <option value="MET">Target Met / Achieved</option>
                <option value="UNDER">Under Target / Pending</option>
              </select>

              <select
                value={tSort}
                onChange={(e) => {
                  setTNameSort("none");
                  setTSort(
                    e.target.value as
                      | "week_asc"
                      | "target_desc"
                      | "achieved_desc"
                      | "status_asc"
                  );
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="week_asc">Sort: Week</option>
                <option value="target_desc">Sort: Target Count (High→Low)</option>
                <option value="achieved_desc">Sort: Achieved (High→Low)</option>
                <option value="status_asc">Sort: Status</option>
              </select>
            </div>
          </div>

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
                        value={tNameSort}
                        onChange={(e) =>
                          setTNameSort(
                            e.target.value as "none" | "asc" | "desc"
                          )
                        }
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold normal-case text-slate-700"
                      >
                        <option value="none">Default</option>
                        <option value="asc">A → Z</option>
                        <option value="desc">Z → A</option>
                      </select>
                    </div>
                  </th>
                  <th className="px-3 py-3">Week</th>
                  <th className="px-3 py-3">Target</th>
                  <th className="px-3 py-3 text-right">Achieved</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTargets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      No weekly targets match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredTargets.map((t, idx) => (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        {resolveMemberLabel(t.admin_email, t.team_member_name)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {t.week_label}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {t.target_description}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                        {t.achieved_count}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            t.status === "Achieved"
                              ? "bg-emerald-50 text-emerald-700"
                              : t.status === "In Progress"
                              ? "bg-blue-50 text-blue-700"
                              : t.status === "Missed"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
