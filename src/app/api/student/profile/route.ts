import { NextResponse } from "next/server";
import { isAllowedStudentEmail, normalizeEmail } from "@/lib/auth";
import { COURSES, getCourseConfig, MASTERS_COURSES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type {
  BacklogEntry,
  BoardScoreType,
  ScoreType,
  SemesterScore,
} from "@/lib/types";

function parseBoardType(raw: unknown): BoardScoreType {
  if (raw === "CGPA_10" || raw === "CGPA_9_5") return raw;
  return "PERCENTAGE";
}

function boardMax(t: BoardScoreType): number {
  if (t === "CGPA_10") return 10;
  if (t === "CGPA_9_5") return 9.5;
  return 100;
}

export async function PUT(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedStudentEmail(user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const fullName = String(body.full_name ?? "").trim();
  const course = String(body.course ?? "").trim();
  const branch = String(body.branch ?? "").trim();
  const currentYear = Number(body.current_year);
  const currentSemester = Number(body.current_semester);
  const scoreType: ScoreType =
    body.score_type === "PERCENTAGE" ? "PERCENTAGE" : "CGPA";
  const tenthScoreType = parseBoardType(body.tenth_score_type);
  const twelfthScoreType = parseBoardType(body.twelfth_score_type);
  const tenthPercentage = Number(body.tenth_percentage);
  const twelfthPercentage = Number(body.twelfth_percentage);
  const hasBacklog = body.has_backlog === true;
  const rawBacklogs = Array.isArray(body.backlogs) ? body.backlogs : [];
  const isMasters = MASTERS_COURSES.has(course);
  const graduationDegree = isMasters
    ? String(body.graduation_degree ?? "").trim()
    : "";
  const graduationScoreType = parseBoardType(body.graduation_score_type);
  const rawGradScore =
    body.graduation_score === null ||
    body.graduation_score === undefined ||
    body.graduation_score === ""
      ? null
      : Number(body.graduation_score);
  const achievements = String(body.achievements_till_12th ?? "").trim();
  const internships = String(body.internships ?? "").trim();
  const projects = String(body.projects ?? "").trim();
  const rawScores = Array.isArray(body.semester_scores)
    ? body.semester_scores
    : [];

  if (!fullName) {
    return NextResponse.json(
      { error: "Full name is required." },
      { status: 400 }
    );
  }

  if (!COURSES.some((c) => c.name === course)) {
    return NextResponse.json({ error: "Invalid course." }, { status: 400 });
  }

  if (!branch) {
    return NextResponse.json(
      { error: "Branch / Specialization is required." },
      { status: 400 }
    );
  }

  const courseConfig = getCourseConfig(course);
  if (
    !Number.isInteger(currentYear) ||
    currentYear < 1 ||
    currentYear > courseConfig.maxYears
  ) {
    return NextResponse.json(
      { error: `Current year must be between 1 and ${courseConfig.maxYears}.` },
      { status: 400 }
    );
  }

  if (
    !Number.isInteger(currentSemester) ||
    currentSemester < 1 ||
    currentSemester > courseConfig.maxSemesters
  ) {
    return NextResponse.json(
      {
        error: `Current semester must be between 1 and ${courseConfig.maxSemesters}.`,
      },
      { status: 400 }
    );
  }

  const tenthMax = boardMax(tenthScoreType);
  if (
    !Number.isFinite(tenthPercentage) ||
    tenthPercentage < 0 ||
    tenthPercentage > tenthMax
  ) {
    return NextResponse.json(
      { error: `10th score must be between 0 and ${tenthMax}.` },
      { status: 400 }
    );
  }

  const twelfthMax = boardMax(twelfthScoreType);
  if (
    !Number.isFinite(twelfthPercentage) ||
    twelfthPercentage < 0 ||
    twelfthPercentage > twelfthMax
  ) {
    return NextResponse.json(
      { error: `12th score must be between 0 and ${twelfthMax}.` },
      { status: 400 }
    );
  }

  const validatedBacklogs: BacklogEntry[] = hasBacklog
    ? rawBacklogs
        .map((b: { semester?: unknown; subject?: unknown }) => ({
          semester: Number(b.semester),
          subject: String(b.subject ?? "").trim(),
        }))
        .filter(
          (b: BacklogEntry) =>
            Number.isInteger(b.semester) && b.semester >= 1 && b.subject.length > 0
        )
    : [];

  if (hasBacklog && validatedBacklogs.length === 0) {
    return NextResponse.json(
      { error: "Please specify semester and subject for at least one backlog." },
      { status: 400 }
    );
  }

  if (isMasters) {
    const gradMax = boardMax(graduationScoreType);
    if (
      rawGradScore === null ||
      !Number.isFinite(rawGradScore) ||
      rawGradScore < 0 ||
      rawGradScore > gradMax
    ) {
      return NextResponse.json(
        { error: `Graduation score must be between 0 and ${gradMax}.` },
        { status: 400 }
      );
    }
  }

  const expectedPastSemesters = currentSemester - 1;
  const maxScore = scoreType === "CGPA" ? 10 : 100;
  const validatedScores: SemesterScore[] = [];

  for (let sem = 1; sem <= expectedPastSemesters; sem++) {
    const match = rawScores.find(
      (item: { semester?: number; score?: number }) =>
        Number(item.semester) === sem
    );
    const val = Number(match?.score);
    if (!Number.isFinite(val) || val < 0 || val > maxScore) {
      return NextResponse.json(
        {
          error: `Please enter a valid ${scoreType} score (0-${maxScore}) for Semester ${sem}.`,
        },
        { status: 400 }
      );
    }
    validatedScores.push({
      semester: sem,
      score: Number(val.toFixed(2)),
    });
  }

  const { data: existing } = await supabase
    .from("students")
    .select("resume_path")
    .eq("id", user.id)
    .maybeSingle();

  const hasResume = Boolean(existing?.resume_path);

  const { data: updated, error } = await supabase
    .from("students")
    .upsert(
      {
        id: user.id,
        email: normalizeEmail(user.email),
        full_name: fullName,
        course,
        branch,
        current_year: currentYear,
        current_semester: currentSemester,
        score_type: scoreType,
        semester_scores: validatedScores,
        tenth_percentage: Number(tenthPercentage.toFixed(2)),
        tenth_score_type: tenthScoreType,
        twelfth_percentage: Number(twelfthPercentage.toFixed(2)),
        twelfth_score_type: twelfthScoreType,
        has_backlog: hasBacklog,
        backlogs: validatedBacklogs,
        graduation_degree: graduationDegree,
        graduation_score:
          isMasters && rawGradScore !== null
            ? Number(rawGradScore.toFixed(2))
            : null,
        graduation_score_type: graduationScoreType,
        achievements_till_12th: achievements,
        internships,
        projects,
        profile_completed: hasResume,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ student: updated });
}
