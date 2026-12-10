import * as XLSX from "xlsx";
import { formatBoardScore, formatSemesterScores } from "./eligibility";
import type {
  Company,
  CompanyResponse,
  DriveCategory,
  PlacementDrive,
  PlacementSelection,
  StudentPlacement,
  StudentProfile,
  WeeklyTarget,
  WeeklyTargetStatus,
} from "./types";

function normHeader(h: unknown): string {
  return String(h ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function toInt(val: unknown): number {
  if (val === null || val === undefined || val === "") return 0;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

function toNullableDate(val: unknown): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const m = String(parsed.m).padStart(2, "0");
      const d = String(parsed.d).padStart(2, "0");
      return `${parsed.y}-${m}-${d}`;
    }
  }
  const s = String(val).trim();
  if (!s) return null;
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toISOString().slice(0, 10);
  }
  return null;
}

function normalizeCategory(val: unknown): DriveCategory {
  const s = String(val ?? "").trim().toLowerCase();
  if (s.includes("both") || (s.includes("tech") && s.includes("non"))) {
    return "Both";
  }
  if (s.includes("non")) {
    return "Non-tech";
  }
  return "Technical";
}

export interface ParsedPlacementWorkbook {
  drives: Array<{
    team_member_name: string;
    company_generated: string;
    category: DriveCategory;
    job_title: string;
    eligibility: string;
    company_package: string;
    drive_date: string | null;
    remarks: string;
  }>;
  selections: Array<{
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
  }>;
  targets: Array<{
    team_member_name: string;
    week_label: string;
    target_description: string;
    target_count: number | null;
    achieved_count: number;
    status: WeeklyTargetStatus;
  }>;
}

export function parsePlacementWorkbook(
  buffer: ArrayBuffer,
  defaultMemberName: string
): ParsedPlacementWorkbook {
  const wb = XLSX.read(buffer, { type: "array" });

  const result: ParsedPlacementWorkbook = {
    drives: [],
    selections: [],
    targets: [],
  };

  // Sheet 1: Placements-IcfaiTech
  const driveSheetName =
    wb.SheetNames.find((s) => normHeader(s).includes("placement") && normHeader(s).includes("icfai")) ??
    wb.SheetNames.find((s) => normHeader(s).includes("drive") || normHeader(s).includes("pipeline")) ??
    wb.SheetNames[0];

  if (driveSheetName && wb.Sheets[driveSheetName]) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[driveSheetName],
      { defval: "" }
    );
    for (const raw of rows) {
      const map = new Map<string, unknown>();
      for (const [k, v] of Object.entries(raw)) {
        map.set(normHeader(k), v);
      }
      const company = String(
        map.get("company generated") ?? map.get("company") ?? ""
      ).trim();
      const member =
        String(
          map.get("placement team member name") ??
            map.get("team member") ??
            map.get("name") ??
            ""
        ).trim() || defaultMemberName;
      if (!company) continue;
      result.drives.push({
        team_member_name: member,
        company_generated: company,
        category: normalizeCategory(map.get("technical/ non-tech") ?? map.get("technical/non-tech") ?? map.get("category")),
        job_title: String(map.get("job title") ?? map.get("role") ?? "").trim(),
        eligibility: String(map.get("eligibility") ?? "").trim(),
        company_package: String(
          map.get("company package") ?? map.get("package") ?? ""
        ).trim(),
        drive_date: toNullableDate(
          map.get("date of placement drive") ?? map.get("drive date")
        ),
        remarks: String(map.get("remarks") ?? "").trim(),
      });
    }
  }

  // Sheet 2: No. of Placements
  const selSheetName =
    wb.SheetNames.find((s) => normHeader(s).includes("no. of placement") || normHeader(s).includes("selection")) ??
    wb.SheetNames[1];

  if (selSheetName && wb.Sheets[selSheetName]) {
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(
      wb.Sheets[selSheetName],
      { header: 1, defval: "" }
    );
    // Find the header row containing "Name" and "Selections"
    const headerIdx = matrix.findIndex((row) => {
      const cells = row.map(normHeader);
      return cells.includes("name") && cells.some((c) => c.includes("selection"));
    });
    if (headerIdx >= 0) {
      const headers = matrix[headerIdx].map(normHeader);
      const colIdx = (needle: string) =>
        headers.findIndex((h) => h === needle || h.includes(needle));
      const idxName = colIdx("name");
      const idxCompany = headers.findIndex((h) => h.includes("company"));
      const idxDate = headers.findIndex((h) => h.includes("date"));
      const idxTotal = headers.findIndex((h) => h === "selections");
      const idxTech = headers.findIndex((h) => h.includes("tech/core"));
      const idxBca = headers.findIndex((h) => h === "bca");
      const idxMca = headers.findIndex((h) => h === "mca");
      const idxBtech = headers.findIndex((h) => h === "btech" || h === "b.tech");
      const idxBscH = headers.findIndex((h) => h.includes("b.sc.(h)") || h.includes("bsc(h)"));
      const idxBscFs = headers.findIndex((h) => h.includes("b.sc.(fs)") || h.includes("bsc(fs)"));
      const idxDip = headers.findIndex((h) => h.includes("diploma"));
      const idxRemarks = headers.findIndex((h) => h === "remarks");

      for (let r = headerIdx + 1; r < matrix.length; r++) {
        const row = matrix[r];
        const name = String(idxName >= 0 ? row[idxName] : "").trim();
        if (!name || name.toLowerCase() === "grand total") continue;

        const bca = idxBca >= 0 ? toInt(row[idxBca]) : 0;
        const mca = idxMca >= 0 ? toInt(row[idxMca]) : 0;
        const btech = idxBtech >= 0 ? toInt(row[idxBtech]) : 0;
        const bscH = idxBscH >= 0 ? toInt(row[idxBscH]) : 0;
        const bscFs = idxBscFs >= 0 ? toInt(row[idxBscFs]) : 0;
        const dip = idxDip >= 0 ? toInt(row[idxDip]) : 0;
        const courseSum = bca + mca + btech + bscH + bscFs + dip;
        const rawTotal = idxTotal >= 0 ? toInt(row[idxTotal]) : 0;
        const total = rawTotal > 0 ? rawTotal : courseSum;
        const techCore = idxTech >= 0 ? toInt(row[idxTech]) : 0;

        // Skip completely empty template rows unless user filled numbers or company
        const companyName = idxCompany >= 0 ? String(row[idxCompany] ?? "").trim() : "";
        if (total === 0 && techCore === 0 && courseSum === 0 && !companyName) {
          continue;
        }

        result.selections.push({
          team_member_name: name || defaultMemberName,
          company_name: companyName,
          drive_date: idxDate >= 0 ? toNullableDate(row[idxDate]) : null,
          total_selections: total,
          tech_core_selections: techCore,
          bca_selections: bca,
          mca_selections: mca,
          btech_selections: btech,
          bsc_h_selections: bscH,
          bsc_fs_selections: bscFs,
          diploma_me_ehv_selections: dip,
          remarks: idxRemarks >= 0 ? String(row[idxRemarks] ?? "").trim() : "",
        });
      }
    }
  }

  // Sheet 3: Weekly Target
  const targetSheetName =
    wb.SheetNames.find((s) => normHeader(s).includes("weekly") || normHeader(s).includes("target")) ??
    wb.SheetNames[2];

  if (targetSheetName && wb.Sheets[targetSheetName]) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[targetSheetName],
      { defval: "" }
    );
    for (const raw of rows) {
      const map = new Map<string, unknown>();
      for (const [k, v] of Object.entries(raw)) {
        map.set(normHeader(k), v);
      }
      const week = String(map.get("week") ?? "").trim();
      const targetDesc = String(map.get("target") ?? "").trim();
      const member = String(map.get("name") ?? "").trim() || defaultMemberName;
      if (!week && !targetDesc) continue;

      const numMatch = targetDesc.match(/\d+/);
      const parsedNum = numMatch ? Number(numMatch[0]) : null;
      const achieved = toInt(map.get("achieved"));
      const rawStatus = String(map.get("status") ?? "").trim();
      const status: WeeklyTargetStatus =
        rawStatus === "Achieved" ||
        rawStatus === "In Progress" ||
        rawStatus === "Missed"
          ? rawStatus
          : "Pending";

      result.targets.push({
        team_member_name: member,
        week_label: week || "Unspecified Week",
        target_description: targetDesc || "—",
        target_count: parsedNum !== null && Number.isFinite(parsedNum) ? parsedNum : null,
        achieved_count: achieved,
        status,
      });
    }
  }

  return result;
}

export function exportPlacementWorkbook(params: {
  drives: PlacementDrive[];
  selections: PlacementSelection[];
  targets: WeeklyTarget[];
  filename?: string;
}) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Placements-IcfaiTech
  const driveRows = params.drives.map((d, idx) => ({
    "S.No.": idx + 1,
    "Placement Team Member Name": d.team_member_name,
    "Company Generated": d.company_generated,
    "Technical/ Non-tech": d.category,
    "Job Title": d.job_title,
    Eligibility: d.eligibility,
    "Company Package": d.company_package,
    "Date of Placement Drive": d.drive_date ?? "",
    Remarks: d.remarks,
  }));
  const wsDrives = XLSX.utils.json_to_sheet(
    driveRows.length > 0
      ? driveRows
      : [
          {
            "S.No.": "",
            "Placement Team Member Name": "",
            "Company Generated": "",
            "Technical/ Non-tech": "",
            "Job Title": "",
            Eligibility: "",
            "Company Package": "",
            "Date of Placement Drive": "",
            Remarks: "",
          },
        ]
  );
  XLSX.utils.book_append_sheet(wb, wsDrives, "Placements-IcfaiTech");

  // Sheet 2: No. of Placements (with grouped header + Grand Total)
  const selAoA: unknown[][] = [
    [
      null,
      "Total Selections (IcfaiTech)",
      null,
      null,
      null,
      null,
      "Coursewise Selections",
    ],
    [
      "S.No.",
      "Name",
      "Company",
      "Drive Date",
      "Selections",
      "Selections in Tech/Core Domain",
      "BCA",
      "MCA",
      "BTECH",
      "B.Sc.(H)",
      "B.Sc.(FS)",
      "Diploma (ME&EHV)",
      "Remarks",
    ],
  ];

  let totAll = 0;
  let totTech = 0;
  let totBca = 0;
  let totMca = 0;
  let totBtech = 0;
  let totBscH = 0;
  let totBscFs = 0;
  let totDip = 0;

  params.selections.forEach((s, idx) => {
    totAll += s.total_selections;
    totTech += s.tech_core_selections;
    totBca += s.bca_selections;
    totMca += s.mca_selections;
    totBtech += s.btech_selections;
    totBscH += s.bsc_h_selections;
    totBscFs += s.bsc_fs_selections;
    totDip += s.diploma_me_ehv_selections;
    selAoA.push([
      idx + 1,
      s.team_member_name,
      s.company_name,
      s.drive_date ?? "",
      s.total_selections,
      s.tech_core_selections,
      s.bca_selections,
      s.mca_selections,
      s.btech_selections,
      s.bsc_h_selections,
      s.bsc_fs_selections,
      s.diploma_me_ehv_selections,
      s.remarks,
    ]);
  });

  selAoA.push([
    null,
    "Grand Total",
    "",
    "",
    totAll,
    totTech,
    totBca,
    totMca,
    totBtech,
    totBscH,
    totBscFs,
    totDip,
    "",
  ]);
  const wsSel = XLSX.utils.aoa_to_sheet(selAoA);
  XLSX.utils.book_append_sheet(wb, wsSel, "No. of Placements");

  // Sheet 3: Weekly Target
  const targetRows = params.targets.map((t) => ({
    Name: t.team_member_name,
    Week: t.week_label,
    Target: t.target_description,
    Achieved: t.achieved_count,
    Status: t.status,
  }));
  const wsTargets = XLSX.utils.json_to_sheet(
    targetRows.length > 0
      ? targetRows
      : [{ Name: "", Week: "", Target: "", Achieved: "", Status: "" }]
  );
  XLSX.utils.book_append_sheet(wb, wsTargets, "Weekly Target");

  XLSX.writeFile(
    wb,
    params.filename ||
      `Campus_Placement_Pipeline_Targets_and_Achievements_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

export function exportAppliedStudentsExcel(params: {
  company: Company;
  students: StudentProfile[];
  responseByStudentId?: Map<string, CompanyResponse>;
  placements?: StudentPlacement[];
  appOrigin?: string;
}) {
  const origin = params.appOrigin || "";
  const rows = params.students.map((s, idx) => {
    const docs = params.responseByStudentId?.get(s.id)?.special_documents ?? [];
    const placement = params.placements?.find(
      (p) =>
        p.student_email.toLowerCase() === s.email.toLowerCase() &&
        p.company_name.toLowerCase() === params.company.name.toLowerCase()
    );
    return {
      "S.No.": idx + 1,
      Name: s.full_name || "N/A",
      Email: s.email,
      Course: s.course,
      Branch: s.branch || "",
      "Year / Sem": `Yr ${s.current_year} / Sem ${s.current_semester}`,
      "10th": formatBoardScore(s.tenth_percentage, s.tenth_score_type),
      "12th": formatBoardScore(s.twelfth_percentage, s.twelfth_score_type),
      Graduation:
        s.graduation_score !== null && s.graduation_score !== undefined
          ? `${s.graduation_degree ? `${s.graduation_degree} — ` : ""}${formatBoardScore(
              s.graduation_score,
              s.graduation_score_type
            )}`
          : "—",
      "Past Sem Scores": formatSemesterScores(s.semester_scores, s.score_type),
      Backlogs: s.has_backlog
        ? Array.isArray(s.backlogs) && s.backlogs.length > 0
          ? s.backlogs.map((b) => `Sem ${b.semester}: ${b.subject}`).join("; ")
          : "Yes"
        : "No",
      "Special Achievements": s.achievements_till_12th?.trim() || "—",
      Internships: s.internships?.trim() || "—",
      Projects: s.projects?.trim() || "—",
      "Special Documents":
        docs.length > 0
          ? docs.map((d) => `${d.label}: ${d.file_name}`).join("; ")
          : "—",
      "CV Link": s.resume_path ? `${origin}/api/resumes/${s.id}` : "Not Uploaded",
      "Selection Status": placement?.status || "Applied",
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0 ? rows : [{ "S.No.": "", Name: "No applicants yet" }]
  );
  XLSX.utils.book_append_sheet(wb, ws, "Applied Students");

  const safeName = params.company.name
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_|_$/g, "");
  XLSX.writeFile(
    wb,
    `PlaceOn_${safeName || "Company"}_Applied_Students_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
