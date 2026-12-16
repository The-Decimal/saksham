import { calculateSemesterResult } from "../core/sks-engine.js";

const DEFAULT_HEADERS = {
  "Content-Type": "application/json",
  "X-SKS-Requested-With": "SakshamWeb"
};

export async function requestSemesterCalculation(payload) {
  const isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";

  if (!isHttp) {
    return {
      ...calculateSemesterResult(payload),
      verification: {
        issuedAt: new Date().toISOString(),
        signed: false,
        signature: null,
        source: "local-preview"
      }
    };
  }

  const response = await fetch("/api/calculate", {
    method: "POST",
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(payload)
  });

  const json = await response.json().catch(() => null);

  if (!response.ok || !json || !json.ok) {
    const message = json?.error?.message || `Calculation request failed (${response.status}).`;
    throw new Error(message);
  }

  return {
    ...json.data,
    verification: {
      ...json.data.verification,
      source: "server-verified"
    }
  };
}

export async function submitStudentFeedback(payload) {
  const isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";

  if (!isHttp) {
    throw new Error("Open the live Vercel site to submit suggestions or update signups.");
  }

  const response = await fetch("/api/feedback", {
    method: "POST",
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(payload)
  });

  const json = await response.json().catch(() => null);

  if (!response.ok || !json || !json.ok) {
    const message = json?.error?.message || `Submission failed (${response.status}).`;
    throw new Error(message);
  }

  return json.data;
}