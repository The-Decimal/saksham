# Saksham — System Architecture

## 1. Overview & Isolation Namespace
- **Application Name:** Saksham
- **Isolation Prefix:** `sks_` (all modules, environment variables, storage sheets, and client keys use this prefix for clean removal)
- **Target Curriculum:** University of Mumbai — Third Year Computer Engineering, Semester V (w.e.f. 2026–2027)
- **Hosting & Runtime:** Vercel (Static ES Modules + Node.js Serverless API routes), zero third-party runtime dependencies

## 2. Directory Layout
- `index.html` — Single-page student portal with Name Entry, Marks Workspace, Verified SGPI Scorecard, Cumulative CGPA drawer, and Optional Feedback slot.
- `styles/sks-main.css` — Mobile-first responsive stylesheet with dedicated `@media print` A4 PDF marksheet rules.
- `vercel.json` — Edge security headers (HSTS, CSP, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, `Cross-Origin-*`) and cache rules.
- `api/curriculum.js` — `GET /api/curriculum` returning the canonical Semester V course list, credit weights, and grade slabs.
- `api/calculate.js` — `POST /api/calculate` validating student marks on the server, computing SGPI, and attaching an optional HMAC-SHA256 integrity seal.
- `api/feedback.js` — `POST /api/feedback` validating name-only suggestions and optional update emails, neutralizing formula injection, and forwarding to Google Sheets via `SKS_SHEETS_WEBHOOK_URL`.
- `src/config/sks-curriculum.js` — Immutable source of truth for Semester V course codes, credit weights (24 total), exam schemes (825 total marks), and University of Mumbai grade slabs.
- `src/config/sks-analytics.js` — Umami analytics configuration (`enabled`, `scriptUrl`, `websiteId`).
- `src/core/sks-validator.js` — Shared input sanitization, spreadsheet formula-injection guard, and numeric bounds validator.
- `src/core/sks-engine.js` — Deterministic SGPI/CGPA calculation engine.
- `src/server/sks-rate-limit.js` — Bounded sliding-window per-IP rate limiter.
- `src/server/sks-http.js` — Reusable security wrapper enforcing method allowlists, `Sec-Fetch-Site` + `Origin` checks, custom anti-CSRF header (`X-SKS-Requested-With`), 16 KB max JSON body parsing, and safe error formatting.
- `src/client/sks-analytics.js` — Safe HTTPS-only Umami script loader and custom event tracker.
- `src/client/sks-api-client.js` — Typed API wrapper calling `/api/calculate` and `/api/feedback`.
- `src/client/sks-feedback.js` — Post-scorecard UI component for name-only suggestions and optional update emails.
- `src/client/sks-app.js` — XSS-safe DOM controller (`textContent` only).
- `scripts/sks-google-apps-script.gs` — Google Sheets Apps Script webhook handler writing to the `sks_responses` tab.
- `tests/sks-engine.test.js` & `tests/sks-api.test.js` — Native Node test suites.

## 3. Security & Zero-Trust Design
- **XSS & Formula Injection Prevention:** All DOM rendering uses `textContent` (zero `innerHTML`), and all spreadsheet cells strip angle brackets and prefix leading `=`, `+`, `-`, `@` characters with `'`.
- **Secret Isolation:** The Google Apps Script webhook URL (`SKS_SHEETS_WEBHOOK_URL`) and shared token (`SKS_SHEETS_SECRET`) exist solely in Vercel server environment variables.
- **Multi-Layer CSRF & Rate Limiting:** Mutations require `application/json`, matching `Origin` host, non-`cross-site` `Sec-Fetch-Site`, `X-SKS-Requested-With: SakshamWeb`, and per-IP rate limits (40/min on calculations, 5/min on feedback).