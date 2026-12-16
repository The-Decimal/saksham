import { createHmac } from "node:crypto";
import { calculateSemesterResult } from "../src/core/sks-engine.js";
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

export default createSecureHandler(
  {
    allowedMethods: ["POST"],
    routeKey: "calculate",
    rateLimit: { windowMs: 60_000, maxRequests: 40 }
  },
  async (_req, res, { body }) => {
    const result = calculateSemesterResult(body);
    const issuedAt = new Date().toISOString();
    const signature = signVerifiedResult(result, issuedAt);

    sendJson(res, 200, {
      ok: true,
      data: {
        ...result,
        verification: {
          issuedAt,
          signed: Boolean(signature),
          signature
        }
      }
    });
  }
);