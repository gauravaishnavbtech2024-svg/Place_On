"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Target,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { PLACEMENT_DRIVE_STATUSES } from "@/lib/constants";
import {
  exportPlacementWorkbook,
  parsePlacementWorkbook,
} from "@/lib/placementExcel";
import type {
  AdminProfile,
  Company,
  DriveCategory,
  PlacementDrive,
  PlacementDriveStatus,
  PlacementSelection,
  WeeklyTarget,
  WeeklyTargetStatus,
} from "@/lib/types";

interface AdminPipelineManagerProps {
  adminEmail: string;
  companies: Company[];
  adminProfiles: AdminProfile[];
  drives: PlacementDrive[];
  selections: PlacementSelection[];
  targets: WeeklyTarget[];
  migrationRequired?: boolean;
  onAdminProfilesChange: (next: AdminProfile[]) => void;
  onDrivesChange: (next: PlacementDrive[]) => void;
  onSelectionsChange: (next: PlacementSelection[]) => void;
  onTargetsChange: (next: WeeklyTarget[]) => void;
}

type SubSheet = "drives" | "selections" | "targets";

export function AdminPipelineManager({
  adminEmail,
  companies,
  adminProfiles,
  drives,
  selections,
  targets,
  migrationRequired = false,
  onAdminProfilesChange,
  onDrivesChange,
  onSelectionsChange,
  onTargetsChange,
}: AdminPipelineManagerProps) {
  const currentProfile = useMemo(
    () =>
      adminProfiles.find(
        (p) => p.email.toLowerCase() === adminEmail.toLowerCase()
      ),
    [adminProfiles, adminEmail]
  );

  const [displayNameInput, setDisplayNameInput] = useState(
    currentProfile?.display_name ?? ""
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [subSheet, setSubSheet] = useState<SubSheet>("drives");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultMemberName =
    displayNameInput.trim() || currentProfile?.display_name || adminEmail;

  // --- Drive Form State ---
  const [editingDriveId, setEditingDriveId] = useState<string | null>(null);
  const [dMember, setDMember] = useState("");
  const [dCompany, setDCompany] = useState("");
  const [dCategory, setDCategory] = useState<DriveCategory>("Technical");
  const [dJobTitle, setDJobTitle] = useState("");
  const [dEligibility, setDEligibility] = useState("");
  const [dPackage, setDPackage] = useState("");
  const [dDate, setDDate] = useState("");
  const [dDriveStatus, setDDriveStatus] =
    useState<PlacementDriveStatus>("Registration Open");
  const [dRemarks, setDRemarks] = useState("");

  const [drivesNameSort, setDrivesNameSort] = useState<"none" | "asc" | "desc">(
    "none"
  );
  const [selectionsNameSort, setSelectionsNameSort] = useState<
    "none" | "asc" | "desc"
  >("none");
  const [targetsNameSort, setTargetsNameSort] = useState<
    "none" | "asc" | "desc"
  >("none");

  const sortedDrives = useMemo(() => {
    const list = [...drives];
    if (drivesNameSort === "asc") {
      list.sort((a, b) =>
        (a.team_member_name || "").localeCompare(b.team_member_name || "")
      );
    } else if (drivesNameSort === "desc") {
      list.sort((a, b) =>
        (b.team_member_name || "").localeCompare(a.team_member_name || "")
      );
    }
    return list;
  }, [drives, drivesNameSort]);

  const sortedSelections = useMemo(() => {
    const list = [...selections];
    if (selectionsNameSort === "asc") {
      list.sort((a, b) =>
        (a.team_member_name || "").localeCompare(b.team_member_name || "")
      );
    } else if (selectionsNameSort === "desc") {
      list.sort((a, b) =>
        (b.team_member_name || "").localeCompare(a.team_member_name || "")
      );
    }
    return list;
  }, [selections, selectionsNameSort]);

  const sortedTargets = useMemo(() => {
    const list = [...targets];
    if (targetsNameSort === "asc") {
      list.sort((a, b) =>
        (a.team_member_name || "").localeCompare(b.team_member_name || "")
      );
    } else if (targetsNameSort === "desc") {
      list.sort((a, b) =>
        (b.team_member_name || "").localeCompare(a.team_member_name || "")
      );
    }
    return list;
  }, [targets, targetsNameSort]);

  // --- Selection Form State ---
  const [editingSelId, setEditingSelId] = useState<string | null>(null);
  const [sMember, setSMember] = useState("");
  const [sCompany, setSCompany] = useState("");
  const [sDate, setSDate] = useState("");
  const [sTotal, setSTotal] = useState("0");
  const [sTechCore, setSTechCore] = useState("0");
  const [sBca, setSBca] = useState("0");
  const [sMca, setSMca] = useState("0");
  const [sBtech, setSBtech] = useState("0");
  const [sBscH, setSBscH] = useState("0");
  const [sBscFs, setSBscFs] = useState("0");
  const [sDip, setSDip] = useState("0");
  const [sRemarks, setSRemarks] = useState("");

  // --- Target Form State ---
  const [editingTargetId, setEditingTargetId] = useState<string | null>(null);
  const [tMember, setTMember] = useState("");
  const [tWeek, setTWeek] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tAchieved, setTAchieved] = useState("0");
  const [tStatus, setTStatus] = useState<WeeklyTargetStatus>("Pending");

  async function saveDisplayName() {
    const trimmed = displayNameInput.trim();
    if (!trimmed) {
      setBanner({ type: "error", text: "Please enter a display name." });
      return;
    }
    setSavingProfile(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, display_name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Failed to save name." });
        return;
      }
      const updated = adminProfiles.filter(
        (p) => p.email.toLowerCase() !== adminEmail.toLowerCase()
      );
      onAdminProfilesChange([...updated, data.profile]);
      setBanner({
        type: "success",
        text: `Saved display name "${trimmed}" for ${adminEmail}.`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error saving display name." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSyncCompanies() {
    const existingIds = new Set(
      drives.map((d) => d.company_id).filter(Boolean) as string[]
    );
    const existingNames = new Set(
      drives.map((d) => d.company_generated.trim().toLowerCase())
    );
    const toSync = companies.filter(
      (c) =>
        !existingIds.has(c.id) &&
        !existingNames.has(c.name.trim().toLowerCase())
    );
    if (toSync.length === 0) {
      setBanner({
        type: "success",
        text: "All posted companies are already synced into the Pipeline table.",
      });
      return;
    }

    setBusy(true);
    setBanner(null);
    try {
      const profileMap = new Map(
        adminProfiles.map((p) => [p.email.toLowerCase(), p.display_name])
      );
      const syncItems = toSync.map((c) => {
        const eligParts: string[] = [];
        if (c.allowed_courses.length > 0) {
          eligParts.push(c.allowed_courses.join(", "));
        }
        if (c.min_sem_cgpa !== null) eligParts.push(`CGPA >= ${c.min_sem_cgpa}`);
        if (c.min_tenth_percentage !== null)
          eligParts.push(`10th >= ${c.min_tenth_percentage}%`);
        if (c.min_twelfth_percentage !== null)
          eligParts.push(`12th >= ${c.min_twelfth_percentage}%`);

        return {
          company_id: c.id,
          admin_email: c.created_by,
          team_member_name:
            profileMap.get(c.created_by.toLowerCase()) ||
            defaultMemberName ||
            c.created_by,
          company_generated: c.name,
          category: "Technical",
          job_title: c.role,
          eligibility: eligParts.join(" | ") || "Open",
          company_package: c.package_ctc,
          drive_date: c.deadline ? c.deadline.slice(0, 10) : null,
          remarks: `Synced from posted drive (${c.location})`,
        };
      });

      const res = await fetch("/api/admin/drives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sync_items: syncItems }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Sync failed." });
        return;
      }
      onDrivesChange([...(data.drives as PlacementDrive[]), ...drives]);
      setBanner({
        type: "success",
        text: `Synced ${data.drives?.length ?? 0} companies into the Pipeline table.`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error during sync." });
    } finally {
      setBusy(false);
    }
  }

  async function handleImportExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setBanner(null);
    try {
      const buf = await file.arrayBuffer();
      const parsed = parsePlacementWorkbook(buf, defaultMemberName);
      if (
        parsed.drives.length === 0 &&
        parsed.selections.length === 0 &&
        parsed.targets.length === 0
      ) {
        setBanner({
          type: "error",
          text: "No data rows found in the uploaded Excel file.",
        });
        return;
      }

      const res = await fetch("/api/admin/import-workbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Import failed." });
        return;
      }

      if (Array.isArray(data.drives) && data.drives.length > 0) {
        onDrivesChange([...(data.drives as PlacementDrive[]), ...drives]);
      }
      if (Array.isArray(data.selections) && data.selections.length > 0) {
        onSelectionsChange([
          ...(data.selections as PlacementSelection[]),
          ...selections,
        ]);
      }
      if (Array.isArray(data.targets) && data.targets.length > 0) {
        onTargetsChange([...(data.targets as WeeklyTarget[]), ...targets]);
      }

      setBanner({
        type: "success",
        text: `Imported ${data.drives?.length ?? 0} pipeline drives, ${
          data.selections?.length ?? 0
        } selection rows, and ${data.targets?.length ?? 0} weekly targets.`,
      });
    } catch {
      setBanner({
        type: "error",
        text: "Failed to parse Excel workbook. Please check the file format.",
      });
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  // --- Drive CRUD ---
  function resetDriveForm() {
    setEditingDriveId(null);
    setDMember("");
    setDCompany("");
    setDCategory("Technical");
    setDJobTitle("");
    setDEligibility("");
    setDPackage("");
    setDDate("");
    setDDriveStatus("Registration Open");
    setDRemarks("");
  }

  function startEditDrive(d: PlacementDrive) {
    setEditingDriveId(d.id);
    setDMember(d.team_member_name);
    setDCompany(d.company_generated);
    setDCategory(d.category);
    setDJobTitle(d.job_title);
    setDEligibility(d.eligibility);
    setDPackage(d.company_package);
    setDDate(d.drive_date ?? "");
    setDDriveStatus(d.drive_status ?? "Registration Open");
    setDRemarks(d.remarks);
  }

  async function saveDrive(e: React.FormEvent) {
    e.preventDefault();
    if (!dCompany.trim()) {
      setBanner({ type: "error", text: "Company Generated is required." });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const payload = {
        id: editingDriveId ?? undefined,
        team_member_name: dMember.trim() || defaultMemberName,
        company_generated: dCompany.trim(),
        category: dCategory,
        job_title: dJobTitle.trim(),
        eligibility: dEligibility.trim(),
        company_package: dPackage.trim(),
        drive_date: dDate || null,
        drive_status: dDriveStatus,
        remarks: dRemarks.trim(),
      };
      const res = await fetch("/api/admin/drives", {
        method: editingDriveId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Failed to save drive." });
        return;
      }
      if (editingDriveId) {
        onDrivesChange(
          drives.map((x) => (x.id === editingDriveId ? data.drive : x))
        );
      } else {
        onDrivesChange([data.drive, ...drives]);
      }
      resetDriveForm();
      setBanner({ type: "success", text: "Placement drive saved." });
    } catch {
      setBanner({ type: "error", text: "Network error saving drive." });
    } finally {
      setBusy(false);
    }
  }

  async function deleteDrive(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/drives?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        onDrivesChange(drives.filter((x) => x.id !== id));
      }
    } finally {
      setBusy(false);
    }
  }

  // --- Selection CRUD ---
  function resetSelForm() {
    setEditingSelId(null);
    setSMember("");
    setSCompany("");
    setSDate("");
    setSTotal("0");
    setSTechCore("0");
    setSBca("0");
    setSMca("0");
    setSBtech("0");
    setSBscH("0");
    setSBscFs("0");
    setSDip("0");
    setSRemarks("");
  }

  function startEditSelection(s: PlacementSelection) {
    setEditingSelId(s.id);
    setSMember(s.team_member_name);
    setSCompany(s.company_name);
    setSDate(s.drive_date ?? "");
    setSTotal(String(s.total_selections));
    setSTechCore(String(s.tech_core_selections));
    setSBca(String(s.bca_selections));
    setSMca(String(s.mca_selections));
    setSBtech(String(s.btech_selections));
    setSBscH(String(s.bsc_h_selections));
    setSBscFs(String(s.bsc_fs_selections));
    setSDip(String(s.diploma_me_ehv_selections));
    setSRemarks(s.remarks);
  }

  async function saveSelection(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const payload = {
        id: editingSelId ?? undefined,
        team_member_name: sMember.trim() || defaultMemberName,
        company_name: sCompany.trim(),
        drive_date: sDate || null,
        total_selections: Number(sTotal) || 0,
        tech_core_selections: Number(sTechCore) || 0,
        bca_selections: Number(sBca) || 0,
        mca_selections: Number(sMca) || 0,
        btech_selections: Number(sBtech) || 0,
        bsc_h_selections: Number(sBscH) || 0,
        bsc_fs_selections: Number(sBscFs) || 0,
        diploma_me_ehv_selections: Number(sDip) || 0,
        remarks: sRemarks.trim(),
      };
      const res = await fetch("/api/admin/selections", {
        method: editingSelId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to save selection record.",
        });
        return;
      }
      if (editingSelId) {
        onSelectionsChange(
          selections.map((x) => (x.id === editingSelId ? data.selection : x))
        );
      } else {
        onSelectionsChange([data.selection, ...selections]);
      }
      resetSelForm();
      setBanner({ type: "success", text: "Selection record saved." });
    } catch {
      setBanner({ type: "error", text: "Network error saving selection." });
    } finally {
      setBusy(false);
    }
  }

  async function deleteSelection(id: string) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/selections?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        onSelectionsChange(selections.filter((x) => x.id !== id));
      }
    } finally {
      setBusy(false);
    }
  }

  // --- Target CRUD ---
  function resetTargetForm() {
    setEditingTargetId(null);
    setTMember("");
    setTWeek("");
    setTDesc("");
    setTAchieved("0");
    setTStatus("Pending");
  }

  function startEditTarget(t: WeeklyTarget) {
    setEditingTargetId(t.id);
    setTMember(t.team_member_name);
    setTWeek(t.week_label);
    setTDesc(t.target_description);
    setTAchieved(String(t.achieved_count));
    setTStatus(t.status);
  }

  async function saveTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!tWeek.trim() || !tDesc.trim()) {
      setBanner({ type: "error", text: "Week and Target are required." });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const payload = {
        id: editingTargetId ?? undefined,
        team_member_name: tMember.trim() || defaultMemberName,
        week_label: tWeek.trim(),
        target_description: tDesc.trim(),
        achieved_count: Number(tAchieved) || 0,
        status: tStatus,
      };
      const res = await fetch("/api/admin/targets", {
        method: editingTargetId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error || "Failed to save weekly target.",
        });
        return;
      }
      if (editingTargetId) {
        onTargetsChange(
          targets.map((x) => (x.id === editingTargetId ? data.target : x))
        );
      } else {
        onTargetsChange([data.target, ...targets]);
      }
      resetTargetForm();
      setBanner({ type: "success", text: "Weekly target saved." });
    } catch {
      setBanner({ type: "error", text: "Network error saving target." });
    } finally {
      setBusy(false);
    }
  }

  async function deleteTarget(id: string) {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/targets?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        onTargetsChange(targets.filter((x) => x.id !== id));
      }
    } finally {
      setBusy(false);
    }
  }

  const grandTotals = useMemo(() => {
    return selections.reduce(
      (acc, s) => ({
        total: acc.total + s.total_selections,
        tech: acc.tech + s.tech_core_selections,
        bca: acc.bca + s.bca_selections,
        mca: acc.mca + s.mca_selections,
        btech: acc.btech + s.btech_selections,
        bscH: acc.bscH + s.bsc_h_selections,
        bscFs: acc.bscFs + s.bsc_fs_selections,
        dip: acc.dip + s.diploma_me_ehv_selections,
      }),
      { total: 0, tech: 0, bca: 0, mca: 0, btech: 0, bscH: 0, bscFs: 0, dip: 0 }
    );
  }, [selections]);

  return (
    <div className="space-y-6">
      {migrationRequired && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Supabase Migration Required</p>
            <p className="mt-0.5 text-xs text-amber-800">
              Please run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                supabase/migration_pipeline_targets.sql
              </code>{" "}
              in your Supabase SQL Editor to enable saving Pipeline Drives,
              Selections, and Weekly Targets.
            </p>
          </div>
        </div>
      )}

      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            {banner.text}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Bar: Display Name + Excel Import/Export + Sync */}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Your Placement Team Member Display Name ({adminEmail})
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={displayNameInput}
              onChange={(e) => setDisplayNameInput(e.target.value)}
              placeholder="e.g. Mr. Amit Singh"
              className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={savingProfile}
              onClick={saveDisplayName}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Name
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-start gap-2.5 lg:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={handleSyncCompanies}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Posted Companies ({companies.length})
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImportExcel}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            Import 3-Sheet Excel
          </button>

          <button
            type="button"
            onClick={() =>
              exportPlacementWorkbook({ drives, selections, targets })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export 3-Sheet Excel
          </button>
        </div>
      </div>

      {/* Sub-sheet Selector */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubSheet("drives")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            subSheet === "drives"
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Briefcase className="h-4 w-4" />
          1. Placements-IcfaiTech ({drives.length})
        </button>
        <button
          type="button"
          onClick={() => setSubSheet("selections")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            subSheet === "selections"
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Award className="h-4 w-4" />
          2. No. of Placements ({selections.length})
        </button>
        <button
          type="button"
          onClick={() => setSubSheet("targets")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            subSheet === "targets"
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Target className="h-4 w-4" />
          3. Weekly Target ({targets.length})
        </button>
      </div>

      {/* SHEET 1: Placements-IcfaiTech */}
      {subSheet === "drives" && (
        <div className="space-y-5">
          <form
            onSubmit={saveDrive}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                {editingDriveId
                  ? "Edit Pipeline Drive"
                  : "Add Pipeline Drive (Placements-IcfaiTech)"}
              </h3>
              {editingDriveId && (
                <button
                  type="button"
                  onClick={resetDriveForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                value={dMember}
                onChange={(e) => setDMember(e.target.value)}
                placeholder={`Team Member (${defaultMemberName})`}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                required
                value={dCompany}
                onChange={(e) => setDCompany(e.target.value)}
                placeholder="Company Generated *"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <select
                value={dCategory}
                onChange={(e) => setDCategory(e.target.value as DriveCategory)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="Technical">Technical</option>
                <option value="Non-tech">Non-tech</option>
                <option value="Both">Both</option>
              </select>
              <input
                type="text"
                value={dJobTitle}
                onChange={(e) => setDJobTitle(e.target.value)}
                placeholder="Job Title"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={dEligibility}
                onChange={(e) => setDEligibility(e.target.value)}
                placeholder="Eligibility (e.g. B.Tech/BCA 60%)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={dPackage}
                onChange={(e) => setDPackage(e.target.value)}
                placeholder="Company Package (e.g. 6.5 LPA)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="date"
                value={dDate}
                onChange={(e) => setDDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <select
                value={dDriveStatus}
                onChange={(e) =>
                  setDDriveStatus(e.target.value as PlacementDriveStatus)
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {PLACEMENT_DRIVE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={dRemarks}
                onChange={(e) => setDRemarks(e.target.value)}
                placeholder="Remarks"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingDriveId ? "Update Drive" : "Add Drive"}
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-3">S.No.</th>
                  <th className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <span>Name</span>
                      <select
                        aria-label="Sort drives by name"
                        value={drivesNameSort}
                        onChange={(e) =>
                          setDrivesNameSort(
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
                  <th className="px-3 py-3">Company Generated</th>
                  <th className="px-3 py-3">Technical / Non-tech</th>
                  <th className="px-3 py-3">Job Title</th>
                  <th className="px-3 py-3">Eligibility</th>
                  <th className="px-3 py-3">Company Package</th>
                  <th className="px-3 py-3">Date of Placement Drive</th>
                  <th className="px-3 py-3">Drive Status</th>
                  <th className="px-3 py-3">Remarks</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedDrives.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No pipeline drives added yet. Add one above, sync posted
                      companies, or import your Excel file.
                    </td>
                  </tr>
                ) : (
                  sortedDrives.map((d, idx) => (
                    <tr key={d.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        {d.team_member_name}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {d.company_generated}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {d.category}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {d.job_title || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {d.eligibility || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {d.company_package || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {d.drive_date || "TBD"}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          {d.drive_status ?? "Registration Open"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {d.remarks || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditDrive(d)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDrive(d.id)}
                            className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SHEET 2: No. of Placements */}
      {subSheet === "selections" && (
        <div className="space-y-5">
          <form
            onSubmit={saveSelection}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Award className="h-4 w-4 text-blue-600" />
                {editingSelId
                  ? "Edit Selection Record"
                  : "Add Selection Record (No. of Placements)"}
              </h3>
              {editingSelId && (
                <button
                  type="button"
                  onClick={resetSelForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <input
                type="text"
                value={sMember}
                onChange={(e) => setSMember(e.target.value)}
                placeholder={`Name (${defaultMemberName})`}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none sm:col-span-2"
              />
              <input
                type="text"
                value={sCompany}
                onChange={(e) => setSCompany(e.target.value)}
                placeholder="Company (optional)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none sm:col-span-2"
              />
              <input
                type="date"
                value={sDate}
                onChange={(e) => setSDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={sRemarks}
                onChange={(e) => setSRemarks(e.target.value)}
                placeholder="Remarks"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />

              {[
                { label: "Total Selections", val: sTotal, set: setSTotal },
                { label: "Tech/Core Domain", val: sTechCore, set: setSTechCore },
                { label: "BCA", val: sBca, set: setSBca },
                { label: "MCA", val: sMca, set: setSMca },
                { label: "BTECH", val: sBtech, set: setSBtech },
                { label: "B.Sc.(H)", val: sBscH, set: setSBscH },
                { label: "B.Sc.(FS)", val: sBscFs, set: setSBscFs },
                { label: "Diploma (ME&EHV)", val: sDip, set: setSDip },
              ].map((f) => (
                <div key={f.label}>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingSelId ? "Update Selection" : "Add Selection"}
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-3">S.No.</th>
                  <th className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <span>Name</span>
                      <select
                        aria-label="Sort selections by name"
                        value={selectionsNameSort}
                        onChange={(e) =>
                          setSelectionsNameSort(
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
                  <th className="px-3 py-3">Company</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3 text-right">Selections</th>
                  <th className="px-3 py-3">Course</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedSelections.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No selection records yet.
                    </td>
                  </tr>
                ) : (
                  sortedSelections.map((s, idx) => {
                    const courseBadges = [
                      { label: "Tech/Core", val: s.tech_core_selections },
                      { label: "BCA", val: s.bca_selections },
                      { label: "MCA", val: s.mca_selections },
                      { label: "BTECH", val: s.btech_selections },
                      { label: "B.Sc.(H)", val: s.bsc_h_selections },
                      { label: "B.Sc.(FS)", val: s.bsc_fs_selections },
                      { label: "Diploma (ME&EHV)", val: s.diploma_me_ehv_selections },
                    ].filter((b) => b.val > 0);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {s.team_member_name}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {s.company_name || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {s.drive_date || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                          {s.total_selections}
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
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditSelection(s)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSelection(s.id)}
                              className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {selections.length > 0 && (
                <tfoot className="bg-slate-100 font-bold text-slate-900">
                  <tr>
                    <td className="px-3 py-2.5" colSpan={4}>
                      Grand Total
                    </td>
                    <td className="px-3 py-2.5 text-right">{grandTotals.total}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: "Tech/Core", val: grandTotals.tech },
                          { label: "BCA", val: grandTotals.bca },
                          { label: "MCA", val: grandTotals.mca },
                          { label: "BTECH", val: grandTotals.btech },
                          { label: "B.Sc.(H)", val: grandTotals.bscH },
                          { label: "B.Sc.(FS)", val: grandTotals.bscFs },
                          { label: "Diploma (ME&EHV)", val: grandTotals.dip },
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
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* SHEET 3: Weekly Target */}
      {subSheet === "targets" && (
        <div className="space-y-5">
          <form
            onSubmit={saveTarget}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Target className="h-4 w-4 text-blue-600" />
                {editingTargetId
                  ? "Edit Weekly Target"
                  : "Add Weekly Target"}
              </h3>
              {editingTargetId && (
                <button
                  type="button"
                  onClick={resetTargetForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                value={tMember}
                onChange={(e) => setTMember(e.target.value)}
                placeholder={`Name (${defaultMemberName})`}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                required
                value={tWeek}
                onChange={(e) => setTWeek(e.target.value)}
                placeholder="Week * (e.g. Week 1 - Nov 2026)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                required
                value={tDesc}
                onChange={(e) => setTDesc(e.target.value)}
                placeholder="Target * (e.g. 5 Drives / 10 Selections)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={tAchieved}
                onChange={(e) => setTAchieved(e.target.value)}
                placeholder="Achieved Count"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <select
                value={tStatus}
                onChange={(e) => setTStatus(e.target.value as WeeklyTargetStatus)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Achieved">Achieved</option>
                <option value="Missed">Missed</option>
              </select>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingTargetId ? "Update Target" : "Add Target"}
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-3">S.No.</th>
                  <th className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <span>Name</span>
                      <select
                        aria-label="Sort targets by name"
                        value={targetsNameSort}
                        onChange={(e) =>
                          setTargetsNameSort(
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
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedTargets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No weekly targets added yet.
                    </td>
                  </tr>
                ) : (
                  sortedTargets.map((t, idx) => (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        {t.team_member_name}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {t.week_label}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {t.target_description}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {t.achieved_count}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {t.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditTarget(t)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTarget(t.id)}
                            className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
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
