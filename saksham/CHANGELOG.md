# Changelog

## [0.5.1] — iOS Glassmorphism UI Theme
### Changed
- `styles/sks-main.css`: Applied iOS-inspired frosted glassmorphism (`backdrop-filter: blur(...) saturate(185%)`, specular inner top highlights, translucent glass buttons, floating segmented switch, and ambient radial backdrop) with full print-mode reset for crisp PDF export.

## [0.5.0] — UI Refinement, Automatic Calculation Logging & PDF Watermark
### Changed
- `index.html` & `styles/sks-main.css`: Removed the academic year/credits badge from the entry view, removed the formula footer bar, fixed `[hidden]` pill visibility, added a diagonal `GENERATED VIA SAKSHAM` PDF print watermark + timestamp seal, and refined the responsive card layout.
- `index.html` & `src/client/sks-app.js`: Simplified the scorecard table to 5 columns (`Code`, `Course Title`, `Marks`, `%`, `Grade`), added a live `X / 12 subjects` progress indicator, persisted marks drafts in `sessionStorage`, and added auto-focus on invalid/missing fields.
- `api/calculate.js`, `api/feedback.js`, `scripts/sks-google-apps-script.gs`, `src/core/sks-validator.js`, `src/client/sks-feedback.js`: Automatically recorded every SGPI calculation (`Student Name`, `SGPI`, `Total Marks`, `Percentage`, `Status`, `Subject-Wise Marks`) into `sks_responses` with a `submissionId`, updating the same row in place when optional suggestions or update emails are submitted.
- `tests/sks-api.test.js`: Updated integration tests to verify automatic calculation sheet logging and `submissionId` linking.

## [0.4.0] — Phase 4: Optional Suggestions, Email Opt-In & Google Sheets Integration
### Added
- `api/feedback.js`, `src/client/sks-feedback.js`, `scripts/sks-google-apps-script.gs`.

## [0.3.0] — Phase 3: Student Calculator Webpage & Umami Analytics
### Added
- `index.html`, `styles/sks-main.css`, `src/config/sks-analytics.js`, `src/client/sks-analytics.js`, `src/client/sks-api-client.js`, `src/client/sks-app.js`.

## [0.2.0] — Phase 2: Zero-Trust Security Layer & Vercel Serverless API
### Added
- `vercel.json`, `src/server/sks-rate-limit.js`, `src/server/sks-http.js`, `api/curriculum.js`, `api/calculate.js`, `tests/sks-api.test.js`, `.env.example`, `.gitignore`.

## [0.1.0] — Phase 1: Architecture, Curriculum Schema & Calculation Engine
### Added
- `package.json`, `src/config/sks-curriculum.js`, `src/core/sks-validator.js`, `src/core/sks-engine.js`, `tests/sks-engine.test.js`, `ARCHITECTURE.md`, `CHANGELOG.md`, `TEARDOWN.md`, `scripts/sks-teardown.sh`.
