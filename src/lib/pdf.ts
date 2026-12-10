import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDateTime } from "./dateFormat";
import { formatBoardScore, formatSemesterScores } from "./eligibility";
import type { Company, CompanyResponse, StudentProfile } from "./types";

export function downloadInterestedStudentsPdf(
  company: Company,
  students: StudentProfile[],
  appOrigin: string,
  responseByStudentId?: Map<string, CompanyResponse>
) {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  // Top Header Banner (#2f228c + #d7201c accent strip)
  doc.setFillColor(47, 34, 140); // #2f228c
  doc.rect(0, 0, 297, 27, "F");
  doc.setFillColor(215, 32, 28); // #d7201c
  doc.rect(0, 27, 297, 1.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("PlaceOn — Placement Monitor", 14, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text("IU Jaipur Campus Placement Cell | Applied Students Report", 14, 19);

  doc.setFontSize(9);
  doc.text(
    `Generated: ${formatDateTime(new Date())}`,
    283,
    12,
    { align: "right" }
  );
  doc.text(`Total Applied: ${students.length}`, 283, 19, { align: "right" });

  // Company Summary Block
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`${company.name} — ${company.role}`, 14, 37);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const deadlineStr = company.description.includes("[DRIVE_DATE_TBD]")
    ? "To Be Decided"
    : formatDateTime(company.deadline);
  doc.text(
    `Package: ${company.package_ctc}   |   Location: ${company.location}   |   Deadline: ${deadlineStr}`,
    14,
    43
  );

  const resumeUrls = students.map((s) =>
    s.resume_path ? `${appOrigin}/api/resumes/${s.id}` : null
  );

  const rows = students.map((student, index) => {
    const boardSummary = [
      `10th: ${formatBoardScore(student.tenth_percentage, student.tenth_score_type)}`,
      `12th: ${formatBoardScore(student.twelfth_percentage, student.twelfth_score_type)}`,
      student.graduation_score !== null && student.graduation_score !== undefined
        ? `Grad${student.graduation_degree ? ` (${student.graduation_degree})` : ""}: ${formatBoardScore(
            student.graduation_score,
            student.graduation_score_type
          )}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const backlogLabel = student.has_backlog
      ? Array.isArray(student.backlogs) && student.backlogs.length > 0
        ? student.backlogs.map((b) => `S${b.semester}: ${b.subject}`).join(", ")
        : "Yes"
      : "None";

    const profileNotes = [
      student.achievements_till_12th?.trim()
        ? `Ach: ${student.achievements_till_12th.trim()}`
        : "",
      student.internships?.trim() ? `Int: ${student.internships.trim()}` : "",
      student.projects?.trim() ? `Proj: ${student.projects.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const docs = responseByStudentId?.get(student.id)?.special_documents ?? [];
    const specialDocsLabel =
      docs.length > 0
        ? docs.map((d) => `${d.label}: ${d.file_name}`).join("\n")
        : "—";

    return [
      String(index + 1),
      student.full_name || "N/A",
      student.email,
      `${student.course} (${student.branch || "General"})\nYr ${student.current_year} / Sem ${student.current_semester}`,
      boardSummary,
      formatSemesterScores(student.semester_scores, student.score_type),
      backlogLabel,
      profileNotes || "—",
      specialDocsLabel,
      student.resume_path ? "Open CV" : "Not Uploaded",
    ];
  });

  autoTable(doc, {
    startY: 48,
    head: [
      [
        "S.No",
        "Name",
        "Email",
        "Program / Sem",
        "10th / 12th / Grad",
        "Past Sem Scores",
        "Backlogs",
        "Achievements / Exp / Projects",
        "Special Docs",
        "CV",
      ],
    ],
    body: rows,
    theme: "grid",
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      valign: "middle",
      overflow: "linebreak",
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [47, 34, 140], // #2f228c
      textColor: [253, 254, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    alternateRowStyles: {
      fillColor: [248, 248, 253],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 25 },
      2: { cellWidth: 34 },
      3: { cellWidth: 25 },
      4: { cellWidth: 32 },
      5: { cellWidth: 36 },
      6: { cellWidth: 20 },
      7: { cellWidth: 44 },
      8: { cellWidth: 26 },
      9: { cellWidth: 18, halign: "center" },
    },
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 9) {
        const url = resumeUrls[data.row.index];
        if (url) {
          doc.link(
            data.cell.x,
            data.cell.y,
            data.cell.width,
            data.cell.height,
            { url }
          );
        }
      }
    },
    willDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 9) {
        const url = resumeUrls[data.row.index];
        if (url) {
          doc.setTextColor(47, 34, 140);
        } else {
          doc.setTextColor(148, 163, 184);
        }
      }
    },
  });

  const safeCompanyName = company.name
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_|_$/g, "");
  doc.save(`PlaceOn_${safeCompanyName || "Company"}_Applied_Students.pdf`);
}
