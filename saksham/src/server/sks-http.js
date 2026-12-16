import { checkRateLimit } from "./sks-rate-limit.js";

const MAX_BODY_BYTES = 16 * 1024;
const CLIENT_SIGNATURE_HEADER = "x-sks-requested-with";
const CLIENT_SIGNATURE_VALUE = "SakshamWeb";

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function extractClientIp(req) {
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }
  const vercelForwarded = req.headers["x-vercel-forwarded-for"];
  if (typeof vercelForwarded === "string" && vercelForwarded.trim()) {
    return vercelForwarded.split(",")[0].trim();
  }
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function applyApiHeaders(res, rateInfo) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (rateInfo) {
    res.setHeader("X-RateLimit-Limit", String(rateInfo.limit));
    res.setHeader("X-RateLimit-Remaining", String(rateInfo.remaining));
    res.setHeader("X-RateLimit-Reset", String(rateInfo.resetAfterSec));
  }
}

function verifyOriginAndCsrf(req, enforceCsrfHeader) {
  const fetchSite = req.headers["sec-fetch-site"];
  if (typeof fetchSite === "string" && fetchSite === "cross-site") {
    throw new HttpError(403, "FORBIDDEN_CROSS_SITE", "Cross-site requests are blocked.");
  }

  const origin = req.headers.origin;
  if (typeof origin === "string" && origin.length > 0) {
    let parsedOrigin;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new HttpError(403, "INVALID_ORIGIN", "Malformed Origin header.");
    }

    const requestHost = req.headers["x-forwarded-host"] || req.headers.host || "";
    const configuredOrigin = (process.env.SKS_ALLOWED_ORIGIN || "").trim();

    const matchesHost = requestHost && parsedOrigin.host === requestHost;
    const matchesConfigured = configuredOrigin && parsedOrigin.origin === configuredOrigin;

    if (!matchesHost && !matchesConfigured) {
      throw new HttpError(403, "FORBIDDEN_ORIGIN", "Request origin is not permitted.");
    }
  }

  if (enforceCsrfHeader) {
    const contentType = req.headers["content-type"] || "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
      throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
    }

    const clientHeader = req.headers[CLIENT_SIGNATURE_HEADER];
    if (clientHeader !== CLIENT_SIGNATURE_VALUE) {
      throw new HttpError(403, "MISSING_CLIENT_HEADER", "Missing required application header.");
    }
  }
}

async function parseJsonBody(req) {
  const declaredLength = Number(req.headers["content-length"] || 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request payload exceeds 16 KB limit.");
  }

  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, "utf8") > MAX_BODY_BYTES) {
        throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request payload exceeds 16 KB limit.");
      }
      return req.body;
    }
    if (typeof req.body === "string") {
      if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
        throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request payload exceeds 16 KB limit.");
      }
      try {
        return JSON.parse(req.body);
      } catch {
        throw new HttpError(400, "INVALID_JSON", "Malformed JSON request body.");
      }
    }
  }

  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request payload exceeds 16 KB limit.");
    }
    chunks.push(buf);
  }

  const rawBody = Buffer.concat(chunks).toString("utf8").trim();
  if (!rawBody) {
    throw new HttpError(400, "EMPTY_BODY", "Request body cannot be empty.");
  }

  try {
    return JSON.parse(rawBody);
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Malformed JSON request body.");
  }
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

export function createSecureHandler(options, handler) {
  const {
    allowedMethods = ["GET"],
    rateLimit = { windowMs: 60_000, maxRequests: 60 },
    routeKey = "default"
  } = options;

  return async function securedEndpoint(req, res) {
    let rateInfo = null;

    try {
      const method = (req.method || "GET").toUpperCase();
      if (!allowedMethods.includes(method)) {
        res.setHeader("Allow", allowedMethods.join(", "));
        applyApiHeaders(res, null);
        return sendJson(res, 405, {
          ok: false,
          error: { code: "METHOD_NOT_ALLOWED", message: `Method ${method} is not allowed.` }
        });
      }

      const clientIp = extractClientIp(req);
      rateInfo = checkRateLimit(`${routeKey}:${clientIp}`, rateLimit);
      applyApiHeaders(res, rateInfo);

      if (!rateInfo.allowed) {
        res.setHeader("Retry-After", String(rateInfo.resetAfterSec));
        return sendJson(res, 429, {
          ok: false,
          error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a moment and try again." }
        });
      }

      const isMutation = !["GET", "HEAD", "OPTIONS"].includes(method);
      verifyOriginAndCsrf(req, isMutation);

      const body = isMutation ? await parseJsonBody(req) : null;
      await handler(req, res, { body, clientIp });
    } catch (err) {
      if (!res.headersSent) {
        applyApiHeaders(res, rateInfo);
      }
      if (err instanceof HttpError) {
        return sendJson(res, err.status, {
          ok: false,
          error: { code: err.code, message: err.message }
        });
      }
      return sendJson(res, 400, {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: err instanceof Error ? err.message : "Invalid request."
        }
      });
    }
  };
}