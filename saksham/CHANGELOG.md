# Changelog

## [0.5.2] — Combined Internal Assessment (IA /40) Marks Input
### Changed
- `src/config/sks-curriculum.js`: Combined `IAT-I (/20)` and `IAT-II (/20)` into a single `IA (/40)` component across all five Semester V theory subjects (`2115111`, `2115112`, `2115113`, `211511#`, `2115211`).
- `tests/sks-engine.test.js`: Updated unit tests for the combined `IA (/40)` component schema and boundary validation.

## [0.5.1] — iOS Glassmorphism UI Theme
### Changed
- `styles/sks-main.css`: Applied iOS-inspired frosted glassmorphism (`backdrop-filter: blur(...) saturate(185%)`, specular inner top highlights, translucent glass buttons, floating segmented switch, and ambient radial backdrop) with full print-mode reset for crisp PDF export.

## [0.5.0] — UI Refinement, Automatic Calculation Logging & PDF Watermark
### Changed
- `index.html`, `styles/sks-main.css`, `api/calculate.js`, `api/feedback.js`, `scripts/sks-google-apps-script.gs`, `src/core/sks-validator.js`, `src/client/sks-app.js`, `src/client/sks-feedback.js`, `tests/sks-api.test.js`.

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
