# Changelog

## [0.4.0] — Phase 4: Optional Suggestions, Email Opt-In & Google Sheets Integration
### Added
- `api/feedback.js`: Added rate-limited (5 req/min per IP) endpoint forwarding validated name-only suggestions and optional update emails to Google Sheets.
- `src/client/sks-feedback.js`: Built post-scorecard UI card allowing suggestions with only the student's entered name and optional email opt-in for future semester updates.
- `scripts/sks-google-apps-script.gs`: Added Google Apps Script receiver writing sanitized rows into the `sks_responses` tab with shared-secret authentication.
- `src/core/sks-validator.js`: Added `sanitizeSheetCell()` (formula-injection defense) and `validateFeedbackPayload()`.
- `src/client/sks-api-client.js`, `src/client/sks-app.js`, `styles/sks-main.css`, `tests/sks-api.test.js`, `.env.example`: Integrated feedback submission and automated verification tests.

## [0.3.0] — Phase 3: Student Calculator Webpage & Umami Analytics
### Added
- `index.html`, `styles/sks-main.css`, `src/config/sks-analytics.js`, `src/client/sks-analytics.js`, `src/client/sks-api-client.js`, `src/client/sks-app.js`.

## [0.2.0] — Phase 2: Zero-Trust Security Layer & Vercel Serverless API
### Added
- `vercel.json`, `src/server/sks-rate-limit.js`, `src/server/sks-http.js`, `api/curriculum.js`, `api/calculate.js`, `tests/sks-api.test.js`, `.env.example`, `.gitignore`.

## [0.1.0] — Phase 1: Architecture, Curriculum Schema & Calculation Engine
### Added
- `package.json`, `src/config/sks-curriculum.js`, `src/core/sks-validator.js`, `src/core/sks-engine.js`, `tests/sks-engine.test.js`, `ARCHITECTURE.md`, `CHANGELOG.md`, `TEARDOWN.md`, `scripts/sks-teardown.sh`.