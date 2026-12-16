import { sanitizeSheetCell, validateFeedbackPayload } from "../src/core/sks-validator.js";
import { createSecureHandler, HttpError, sendJson } from "../src/server/sks-http.js";

function resolveWebhookUrl() {
    const raw = (process.env.SKS_SHEETS_WEBHOOK_URL || "").trim();
    if (!raw) {
        throw new HttpError(
            503,
            "FEEDBACK_NOT_CONFIGURED",
            "Suggestions and update signups are not connected yet."
        );
    }

    let parsed;
    try {
        parsed = new URL(raw);
    } catch {
        throw new HttpError(500, "INVALID_WEBHOOK_CONFIG", "Server webhook configuration is invalid.");
    }

    if (parsed.protocol !== "https:") {
        throw new HttpError(500, "INSECURE_WEBHOOK_CONFIG", "Webhook endpoint must use HTTPS.");
    }

    return parsed.toString();
}

export default createSecureHandler(
    {
        allowedMethods: ["POST"],
        routeKey: "feedback",
        rateLimit: { windowMs: 60_000, maxRequests: 5 }
    },
    async (_req, res, { body }) => {
        const validated = validateFeedbackPayload(body);
        const webhookUrl = resolveWebhookUrl();
        const webhookSecret = (process.env.SKS_SHEETS_SECRET || "").trim();

        const submissionType =
            validated.suggestion && validated.email
                ? "Suggestion + Updates"
                : validated.suggestion
                    ? "Suggestion"
                    : "Updates Opt-In";

        const upstreamPayload = {
            secret: webhookSecret,
            timestamp: new Date().toISOString(),
            studentName: sanitizeSheetCell(validated.studentName, 60),
            type: submissionType,
            suggestion: validated.suggestion,
            email: validated.email,
            sgpi: validated.sgpi
        };

        let upstreamRes;
        try {
            upstreamRes = await fetch(webhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(upstreamPayload),
                signal: AbortSignal.timeout(8000)
            });
        } catch {
            throw new HttpError(502, "UPSTREAM_UNREACHABLE", "Could not reach response storage. Please try again.");
        }

        const upstreamJson = await upstreamRes.json().catch(() => null);
        if (!upstreamRes.ok || !upstreamJson || upstreamJson.ok !== true) {
            throw new HttpError(502, "UPSTREAM_REJECTED", "Unable to record your response right now.");
        }

        sendJson(res, 200, {
            ok: true,
            data: {
                received: true,
                type: submissionType
            }
        });
    }
);