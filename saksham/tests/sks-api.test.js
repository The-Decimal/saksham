import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import calculateHandler from "../api/calculate.js";
import curriculumHandler from "../api/curriculum.js";
import feedbackHandler from "../api/feedback.js";
import { SKS_COURSES } from "../src/config/sks-curriculum.js";
import { resetRateLimits } from "../src/server/sks-rate-limit.js";

function startTestServer(handler) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => handler(req, res));
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(done))
      });
    });
  });
}

function buildSamplePayload() {
  const entries = {};
  for (const course of SKS_COURSES) {
    entries[course.code] = { total: Math.round(course.maxMarks * 0.82) };
  }
  return { studentName: "Ananya Deshmukh", entries };
}

test("GET /api/curriculum returns Semester V schema with security headers", async () => {
  resetRateLimits();
  const srv = await startTestServer(curriculumHandler);
  try {
    const res = await fetch(`${srv.url}/api/curriculum`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(body.ok, true);
    assert.equal(body.data.courses.length, 12);
    assert.equal(body.data.program.totalCredits, 24);
  } finally {
    await srv.close();
  }
});

test("POST /api/calculate verifies marks, logs to Sheets webhook, and returns submissionId", async () => {
  resetRateLimits();
  process.env.SKS_SIGNING_SECRET = "test_secret_key_for_saksham_unit_tests_2026";
  let loggedRow = null;

  const mockSheetsSrv = await startTestServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    loggedRow = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: true }));
  });

  process.env.SKS_SHEETS_WEBHOOK_URL = mockSheetsSrv.url.replace("http://", "https://");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const normalized = String(url).replace("https://127.0.0.1:", "http://127.0.0.1:");
    return originalFetch(normalized, opts);
  };

  const srv = await startTestServer(calculateHandler);

  try {
    const res = await originalFetch(`${srv.url}/api/calculate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SKS-Requested-With": "SakshamWeb"
      },
      body: JSON.stringify(buildSamplePayload())
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.data.studentName, "Ananya Deshmukh");
    assert.equal(body.data.summary.sgpi, 9);
    assert.equal(body.data.verification.signed, true);
    assert.equal(typeof body.data.verification.submissionId, "string");
    assert.equal(loggedRow.action, "calculate");
    assert.equal(loggedRow.submissionId, body.data.verification.submissionId);
    assert.equal(loggedRow.studentName, "Ananya Deshmukh");
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.SKS_SIGNING_SECRET;
    delete process.env.SKS_SHEETS_WEBHOOK_URL;
    await srv.close();
    await mockSheetsSrv.close();
  }
});

test("blocks cross-site requests and requests missing custom CSRF header", async () => {
  resetRateLimits();
  const srv = await startTestServer(calculateHandler);

  try {
    const missingHeaderRes = await fetch(`${srv.url}/api/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildSamplePayload())
    });
    assert.equal(missingHeaderRes.status, 403);

    const crossSiteRes = await fetch(`${srv.url}/api/calculate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SKS-Requested-With": "SakshamWeb",
        "Sec-Fetch-Site": "cross-site"
      },
      body: JSON.stringify(buildSamplePayload())
    });
    assert.equal(crossSiteRes.status, 403);
  } finally {
    await srv.close();
  }
});

test("enforces per-IP rate limiting on POST /api/calculate", async () => {
  resetRateLimits();
  const srv = await startTestServer(calculateHandler);

  try {
    let lastStatus = 200;
    for (let i = 0; i < 42; i += 1) {
      const res = await fetch(`${srv.url}/api/calculate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SKS-Requested-With": "SakshamWeb"
        },
        body: JSON.stringify(buildSamplePayload())
      });
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  } finally {
    await srv.close();
  }
});

test("POST /api/feedback validates name-only suggestions and neutralizes formula injection", async () => {
  resetRateLimits();
  let capturedBody = null;

  const mockSheetsSrv = await startTestServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    capturedBody = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: true }));
  });

  process.env.SKS_SHEETS_WEBHOOK_URL = mockSheetsSrv.url.replace("http://", "https://");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const normalized = String(url).replace("https://127.0.0.1:", "http://127.0.0.1:");
    return originalFetch(normalized, opts);
  };

  const apiSrv = await startTestServer(feedbackHandler);

  try {
    const res = await originalFetch(`${apiSrv.url}/api/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SKS-Requested-With": "SakshamWeb"
      },
      body: JSON.stringify({
        submissionId: "123e4567-e89b-12d3-a456-426614174000",
        studentName: "Kabir Joshi",
        suggestion: "=HYPERLINK(\"http://evil.example\") Add Sem VI please",
        email: "",
        sgpi: 8.75
      })
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.data.type, "Suggestion");
    assert.equal(capturedBody.action, "feedback");
    assert.equal(capturedBody.submissionId, "123e4567-e89b-12d3-a456-426614174000");
    assert.equal(capturedBody.studentName, "Kabir Joshi");
    assert.equal(capturedBody.email, "");
    assert.equal(capturedBody.suggestion.startsWith("'="), true);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.SKS_SHEETS_WEBHOOK_URL;
    await apiSrv.close();
    await mockSheetsSrv.close();
  }
});

test("POST /api/feedback rejects empty feedback and invalid email formats", async () => {
  resetRateLimits();
  process.env.SKS_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/example/exec";
  const srv = await startTestServer(feedbackHandler);

  try {
    const emptyRes = await fetch(`${srv.url}/api/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SKS-Requested-With": "SakshamWeb"
      },
      body: JSON.stringify({ studentName: "Meera Nair", suggestion: "", email: "" })
    });
    assert.equal(emptyRes.status, 400);

    const badEmailRes = await fetch(`${srv.url}/api/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SKS-Requested-With": "SakshamWeb"
      },
      body: JSON.stringify({ studentName: "Meera Nair", suggestion: "", email: "not-an-email" })
    });
    assert.equal(badEmailRes.status, 400);
  } finally {
    delete process.env.SKS_SHEETS_WEBHOOK_URL;
    await srv.close();
  }
});
