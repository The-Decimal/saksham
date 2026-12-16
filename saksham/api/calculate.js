import { createHmac, randomUUID } from "node:crypto";
import { calculateSemesterResult } from "../src/core/sks-engine.js";
import { sanitizeSheetCell } from "../src/core/sks-validator.js";
import { createSecureHandler, sendJson } from "../src/server/sks-http.js";

function signVerifiedResult(result, issuedAt) {
  const secret = (process.env.SKS_SIGNING_SECRET || "").trim();
  if (!secret) {
    return null;
  }

  const canonical = JSON.stringify({
    issuedAt,
    studentName: result.studentName,
    sgpi: result.summary.sgpi,
    totalObtained: result.summary.totalObtained,
    totalCreditPoints: result.summary.totalCreditPoints,
    status: result.summary.status
  });

  return createHmac("sha256", secret).update(canonical).digest("hex");
}

function formatSubjectSummary(subjects) {
  return subjects
    .map((sub) => {
      const scoreText = sub.absent ? "Ab" : `${sub.obtained}/${sub.maxMarks}`;
      return `${sub.title} (${sub.code}): ${scoreText} [${sub.grade}]`;
    })
    .join(" | ");
}

async function logCalculationToSheets(result, submissionId, issuedAt) {
  const rawUrl = (process.env.SKS_SHEETS_WEBHOOK_URL || "").trim();
  if (!rawUrl) {
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return;
  }
  if (parsedUrl.protocol !== "https:") {
    return;
  }

  const webhookSecret = (process.env.SKS_SHEETS_SECRET || "").trim();
  const payload = {
    action: "calculate",
    secret: webhookSecret,
    submissionId,
    timestamp: issuedAt,
    studentName: sanitizeSheetCell(result.studentName, 60),
    sgpi: result.summary.sgpi,
    totalMarks: `${result.summary.totalObtained} / ${result.summary.totalMaxMarks}`,
    percentage: `${result.summary.overallPercentage.toFixed(2)}%`,
    status: `${result.summary.overallGrade} (${result.summary.status})`,
    subjectSummary: sanitizeSheetCell(formatSubjectSummary(result.subjects), 1800)
  };

  try {
    await fetch(parsedUrl.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4500)
    });
  } catch {
    // Non-blocking: never fail student SGPI calculation if Google Sheets is slow
  }
}

export default createSecureHandler(
  {
    allowedMethods: ["POST"],
    routeKey: "calculate",
    rateLimit: { windowMs: 60_000, maxRequests: 40 }
  },
  async (_req, res, { body }) => {
    const result = calculateSemesterResult(body);
    const issuedAt = new Date().toISOString();
    const submissionId = randomUUID();
    const signature = signVerifiedResult(result, issuedAt);

    await logCalculationToSheets(result, submissionId, issuedAt);

    sendJson(res, 200, {
      ok: true,
      data: {
        ...result,
        verification: {
          submissionId,
          issuedAt,
          signed: Boolean(signature),
          signature
        }
      }
    });
  }
);
