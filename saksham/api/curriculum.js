import {
  SKS_ABSENT_GRADE,
  SKS_COURSES,
  SKS_GRADE_SLABS,
  SKS_PROGRAM_META
} from "../src/config/sks-curriculum.js";
import { createSecureHandler, sendJson } from "../src/server/sks-http.js";

export default createSecureHandler(
  {
    allowedMethods: ["GET"],
    routeKey: "curriculum",
    rateLimit: { windowMs: 60_000, maxRequests: 90 }
  },
  async (_req, res) => {
    sendJson(res, 200, {
      ok: true,
      data: {
        program: SKS_PROGRAM_META,
        courses: SKS_COURSES,
        gradeSlabs: SKS_GRADE_SLABS,
        absentGrade: SKS_ABSENT_GRADE
      }
    });
  }
);