import { SKS_COURSES, SKS_COURSE_MAP } from "../config/sks-curriculum.js";

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;
const MULTILINE_CONTROL_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_TAG_CHARS_REGEX = /[<>`"']/g;
const ANGLE_BRACKETS_REGEX = /[<>]/g;
const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;
const NAME_PATTERN = /^[a-zA-Z0-9 .,'()_-]+$/;
const EMAIL_PATTERN = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function sanitizeText(rawValue, maxLength = 60) {
  if (typeof rawValue !== "string") {
    return "";
  }
  return rawValue
    .replace(CONTROL_CHARS_REGEX, "")
    .replace(HTML_TAG_CHARS_REGEX, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeSheetCell(rawValue, maxLength = 500) {
  if (typeof rawValue !== "string") {
    return "";
  }
  const cleaned = rawValue
    .replace(MULTILINE_CONTROL_REGEX, "")
    .replace(ANGLE_BRACKETS_REGEX, "")
    .trim()
    .slice(0, maxLength);

  if (!cleaned) {
    return "";
  }
  return FORMULA_PREFIX_REGEX.test(cleaned) ? `'${cleaned}` : cleaned;
}

export function validateStudentName(rawName) {
  const cleaned = sanitizeText(rawName, 60);
  if (cleaned.length < 2) {
    throw new Error("Student name must be at least 2 characters long.");
  }
  if (!NAME_PATTERN.test(cleaned)) {
    throw new Error("Student name contains unsupported special characters.");
  }
  return cleaned;
}

export function validateCustomTitle(course, rawTitle) {
  if (!course.customTitleAllowed || rawTitle === undefined || rawTitle === null || rawTitle === "") {
    return course.title;
  }
  const cleaned = sanitizeText(rawTitle, 80);
  if (cleaned.length < 2) {
    return course.title;
  }
  if (!NAME_PATTERN.test(cleaned)) {
    throw new Error(`Custom subject name for ${course.code} contains unsupported characters.`);
  }
  return cleaned;
}

function parseFiniteMark(value, label, maxMarks) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a valid number.`);
  }
  if (value < 0 || value > maxMarks) {
    throw new Error(`${label} must be between 0 and ${maxMarks}.`);
  }
  const rounded = Math.round(value * 100) / 100;
  if (Math.abs(rounded - value) > 1e-6) {
    throw new Error(`${label} supports up to 2 decimal places.`);
  }
  return rounded;
}

export function validateSubjectEntry(course, rawEntry) {
  if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) {
    throw new Error(`Missing marks entry for ${course.code} (${course.title}).`);
  }

  const displayTitle = validateCustomTitle(course, rawEntry.customTitle);

  if (rawEntry.absent === true) {
    return {
      code: course.code,
      title: displayTitle,
      absent: true,
      obtained: 0,
      breakdown: {}
    };
  }

  if (rawEntry.components && typeof rawEntry.components === "object" && !Array.isArray(rawEntry.components)) {
    const breakdown = {};
    let sum = 0;

    for (const comp of course.components) {
      if (!(comp.key in rawEntry.components)) {
        throw new Error(`Missing ${comp.label} marks for ${course.code} (${displayTitle}).`);
      }
      const mark = parseFiniteMark(
        rawEntry.components[comp.key],
        `${displayTitle} - ${comp.label}`,
        comp.maxMarks
      );
      breakdown[comp.key] = mark;
      sum += mark;
    }

    const totalObtained = Math.round(sum * 100) / 100;
    return {
      code: course.code,
      title: displayTitle,
      absent: false,
      obtained: totalObtained,
      breakdown
    };
  }

  if ("total" in rawEntry) {
    const totalObtained = parseFiniteMark(rawEntry.total, `${displayTitle} Total`, course.maxMarks);
    return {
      code: course.code,
      title: displayTitle,
      absent: false,
      obtained: totalObtained,
      breakdown: {}
    };
  }

  throw new Error(`Provide either component marks or total marks for ${course.code} (${displayTitle}).`);
}

export function validateCalculationPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Invalid calculation payload.");
  }

  const studentName = validateStudentName(payload.studentName);
  const rawEntries = payload.entries;

  if (!rawEntries || typeof rawEntries !== "object" || Array.isArray(rawEntries)) {
    throw new Error("Subject marks entries are required.");
  }

  const allowedCodes = new Set(Object.keys(SKS_COURSE_MAP));
  for (const key of Object.keys(rawEntries)) {
    if (!allowedCodes.has(key)) {
      throw new Error(`Unknown course code supplied: ${sanitizeText(key, 20)}.`);
    }
  }

  const validatedEntries = SKS_COURSES.map((course) =>
    validateSubjectEntry(course, rawEntries[course.code])
  );

  return {
    studentName,
    entries: validatedEntries
  };
}

export function validateFeedbackPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Invalid feedback payload.");
  }

  const studentName = validateStudentName(payload.studentName);

  let submissionId = "";
  if (typeof payload.submissionId === "string" && UUID_PATTERN.test(payload.submissionId.trim())) {
    submissionId = payload.submissionId.trim();
  }

  const rawSuggestion = typeof payload.suggestion === "string" ? payload.suggestion : "";
  const suggestion = sanitizeSheetCell(rawSuggestion, 500);

  if (suggestion.length > 0 && suggestion.length < 3) {
    throw new Error("Suggestion must be at least 3 characters long.");
  }

  const rawEmail = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  let email = "";

  if (rawEmail.length > 0) {
    if (rawEmail.length > 120 || FORMULA_PREFIX_REGEX.test(rawEmail) || !EMAIL_PATTERN.test(rawEmail)) {
      throw new Error("Please enter a valid email address.");
    }
    email = rawEmail;
  }

  if (!suggestion && !email) {
    throw new Error("Enter a suggestion, an email address for updates, or both.");
  }

  let sgpi = null;
  if (typeof payload.sgpi === "number" && Number.isFinite(payload.sgpi) && payload.sgpi >= 0 && payload.sgpi <= 10) {
    sgpi = Math.round(payload.sgpi * 100) / 100;
  }

  return {
    submissionId,
    studentName,
    suggestion,
    email,
    sgpi
  };
}
