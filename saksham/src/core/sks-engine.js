import {
  SKS_ABSENT_GRADE,
  SKS_COURSES,
  SKS_COURSE_MAP,
  SKS_GRADE_SLABS,
  SKS_PROGRAM_META
} from "../config/sks-curriculum.js";
import { validateCalculationPayload } from "./sks-validator.js";

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function resolvePercentageGrade(percentage, isAbsent = false) {
  if (isAbsent) {
    return SKS_ABSENT_GRADE;
  }

  const normalizedPct = roundTo(percentage, 4);

  if (normalizedPct >= 90.0) {
    return SKS_GRADE_SLABS[0];
  }

  for (const slab of SKS_GRADE_SLABS) {
    if (normalizedPct >= slab.minPct && normalizedPct < slab.maxPct) {
      return slab;
    }
  }

  return SKS_GRADE_SLABS[SKS_GRADE_SLABS.length - 1];
}

export function resolveGpaGrade(sgpi, hasBacklog = false) {
  if (hasBacklog || sgpi < 4.0) {
    return SKS_GRADE_SLABS[SKS_GRADE_SLABS.length - 1];
  }

  const normalizedGpa = roundTo(sgpi, 4);

  if (normalizedGpa >= 9.0) {
    return SKS_GRADE_SLABS[0];
  }

  for (const slab of SKS_GRADE_SLABS) {
    if (normalizedGpa >= slab.minGpa && normalizedGpa < slab.maxGpa) {
      return slab;
    }
  }

  return SKS_GRADE_SLABS[SKS_GRADE_SLABS.length - 1];
}

export function evaluateCourse(course, validatedEntry) {
  const rawPercentage = (validatedEntry.obtained / course.maxMarks) * 100;
  const percentage = roundTo(rawPercentage, 2);
  const gradeInfo = resolvePercentageGrade(rawPercentage, validatedEntry.absent);
  const creditPoints = gradeInfo.points * course.credits;
  const passed = !validatedEntry.absent && gradeInfo.points >= 4;

  return {
    code: course.code,
    title: validatedEntry.title,
    category: course.category,
    credits: course.credits,
    maxMarks: course.maxMarks,
    obtained: validatedEntry.obtained,
    breakdown: validatedEntry.breakdown,
    absent: validatedEntry.absent,
    percentage,
    grade: gradeInfo.grade,
    gradeLabel: gradeInfo.label,
    gradePoint: gradeInfo.points,
    creditPoints,
    passed
  };
}

export function calculateSemesterResult(payload) {
  const { studentName, entries } = validateCalculationPayload(payload);

  const subjects = entries.map((entry) => {
    const course = SKS_COURSE_MAP[entry.code];
    return evaluateCourse(course, entry);
  });

  const totalObtained = roundTo(
    subjects.reduce((acc, item) => acc + item.obtained, 0),
    2
  );
  const totalCredits = SKS_COURSES.reduce((acc, item) => acc + item.credits, 0);
  const totalCreditPoints = subjects.reduce((acc, item) => acc + item.creditPoints, 0);

  const sgpi = roundTo(totalCreditPoints / totalCredits, 2);
  const overallPercentage = roundTo((totalObtained / SKS_PROGRAM_META.totalMaxMarks) * 100, 2);
  const failedSubjects = subjects.filter((item) => !item.passed);
  const hasBacklog = failedSubjects.length > 0;
  const overallGrade = resolveGpaGrade(sgpi, hasBacklog);

  return {
    program: SKS_PROGRAM_META,
    studentName,
    subjects,
    summary: {
      totalObtained,
      totalMaxMarks: SKS_PROGRAM_META.totalMaxMarks,
      overallPercentage,
      totalCredits,
      totalCreditPoints,
      sgpi,
      overallGrade: overallGrade.grade,
      overallGradeLabel: overallGrade.label,
      status: hasBacklog ? "KT / Unsuccessful" : "Pass",
      hasBacklog,
      failedCount: failedSubjects.length
    }
  };
}

export function calculateCumulativeCgpa(semesterRecords) {
  if (!Array.isArray(semesterRecords) || semesterRecords.length === 0) {
    throw new Error("At least one semester record is required to compute CGPA.");
  }

  let weightedSum = 0;
  let totalCredits = 0;

  for (const record of semesterRecords) {
    if (
      !record ||
      typeof record.sgpi !== "number" ||
      !Number.isFinite(record.sgpi) ||
      record.sgpi < 0 ||
      record.sgpi > 10 ||
      typeof record.credits !== "number" ||
      !Number.isFinite(record.credits) ||
      record.credits <= 0
    ) {
      throw new Error("Each semester record requires a valid SGPI (0-10) and positive credits.");
    }
    weightedSum += record.sgpi * record.credits;
    totalCredits += record.credits;
  }

  const cgpi = roundTo(weightedSum / totalCredits, 2);
  const gradeInfo = resolveGpaGrade(cgpi, false);

  return {
    cgpi,
    totalCredits,
    overallGrade: gradeInfo.grade,
    overallGradeLabel: gradeInfo.label
  };
}