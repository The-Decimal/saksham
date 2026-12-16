# Saksham — System Architecture

## 1. Overview & Isolation Namespace
- **Application Name:** Saksham
- **Isolation Prefix:** `sks_` (all modules, environment variables, storage sheets, and client keys use this prefix for clean removal)
- **Target Curriculum:** University of Mumbai — Third Year Computer Engineering, Semester V (w.e.f. 2026–2027)
- **Hosting & Runtime:** Vercel (Static ES Modules + Node.js Serverless API routes), zero third-party runtime dependencies

## 2. Directory Layout
- `index.html` — Streamlined student portal with Name Entry, Marks Workspace, 5-column Verified SGPI Scorecard, Print/PDF watermark, Cumulative CGPA drawer, and Optional Feedback slot.
- `styles/sks-main.css` — iOS-inspired frosted glassmorphism stylesheet (`backdrop-filter: blur(...) saturate(185%)`) with `[hidden]` override and dedicated `@media print` PDF watermark and seal rules.
- `vercel.json` — Edge security headers (HSTS, CSP, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, `Cross-Origin-*`) and cache rules.
- `api/curriculum.js` — `GET /api/curriculum` returning the canonical Semester V course list, credit weights, and grade slabs.
- `api/calculate.js` — `POST /api/calculate` validating student marks, computing SGPI, generating a UUID `submissionId`, and asynchronously logging the full calculation record to Google Sheets.
- `api/feedback.js` — `POST /api/feedback` validating name-only suggestions and optional update emails, neutralizing formula injection, and linking to the student's `submissionId` row in Google Sheets.
- `src/config/sks-curriculum.js` — Immutable source of truth for Semester V course codes, credit weights (24 total), exam schemes (`IA` out of 40 + `End Sem Exam` out of 60 for theory; `Term Work` / `Oral & Practical` for labs; 825 total marks), and University of Mumbai grade slabs.
- `src/config/sks-analytics.js` — Umami analytics configuration (`enabled`, `scriptUrl`, `websiteId`).
- `src/core/sks-validator.js` — Shared input sanitization, spreadsheet formula-injection guard, UUID check, and numeric bounds validator.
- `src/core/sks-engine.js` — Deterministic SGPI/CGPA calculation engine.
- `src/server/sks-rate-limit.js` & `src/server/sks-http.js` — Bounded per-IP rate limiter, CSRF/Origin checks, and 16 KB JSON body parser.
- `src/client/sks-analytics.js`, `src/client/sks-api-client.js`, `src/client/sks-feedback.js`, `src/client/sks-app.js` — XSS-safe DOM controllers (`textContent` only) with `sessionStorage` draft persistence.
- `scripts/sks-google-apps-script.gs` — Google Sheets Apps Script webhook handler writing unified calculation + feedback rows to `sks_responses`.

## 3. Security & Zero-Trust Design
- **XSS & Formula Injection Prevention:** All DOM rendering uses `textContent` (zero `innerHTML`), and all spreadsheet cells strip angle brackets and prefix leading `=`, `+`, `-`, `@` characters with `'`.
- **Non-Blocking Persistence:** `POST /api/calculate` enforces a 4.5s timeout on Google Sheets logging so student calculations succeed immediately regardless of upstream latency.
