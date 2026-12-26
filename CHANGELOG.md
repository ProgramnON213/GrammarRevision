# Changelog

All notable user-facing changes to the Azota-Style Test Platform are documented here.

## [Unreleased]

## [3.0.0] - 2026-12-26

### Added
- **Product polish & open-source readiness:** Added custom Zen CBT favicon (`workspace/public/favicon.svg`), OpenGraph & `theme-color` metadata (`workspace/index.html`), MIT `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, GitHub issue/PR templates, and a product-focused `README.md` with live demo links, architecture diagram, and teacher quickstart.
- **Rich academic content renderer (`rich-content`):** Added XSS-safe `<RichContent />` and `<MermaidDiagram />` components supporting Markdown, responsive GFM tables, KaTeX LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), `mhchem` chemistry equations (`\ce{...}`, `\pu{...}`), static images, sanitized inline SVG, and strictly lazy-loaded Mermaid diagrams with Light/Dark theme and print styling.
- **Multi-type & multi-subject question contract (`test-package-v2`):** Extended the `Question` schema into a backward-compatible discriminated union supporting single-choice (`mcq`), multi-select (`multi_select`), and Vietnamese `"Đúng Sai"` (`true_false` with auto-assigned `a/b/c/d` statement IDs), optional `subject` and per-question `points`, `TestDefinition` `version: 1 | 2`, and recursive `exercise/<subject>/*.json` validation.
- **Multi-subject sample banks & V2 test fixture:** Added sample Vietnamese Math (`exercise/math/ham-so-va-hinh-hoc.json`) and Chemistry (`exercise/chemistry/hoa-hoc-co-ban.json`) banks plus `workspace/public/tests/sample-multi-subject.json`.
- **Multi-type student exam runner & Vietnamese UX (`exam-runner-v2`):** Upgraded student exams (`#/` and `#/t/<token>`) to 100% Vietnamese, subject-agnostic copy with interactive controls for `mcq`, `multi_select`, and Vietnamese `"Đúng / Sai"` (`a/b/c/d`), `<RichContent />` rendering across stems/options/statements/descriptions/explanations, `"Làm dở"` partial-answer tracking in `QuestionPalette` and `SubmitConfirmDialog`, MOET 2025 progressive partial scoring (`0/10/25/50/100%`) with weighted 10-point normalization, per-statement review on `ExamScorecard`, and versioned `azota-exam-v2:<token>` draft/result persistence.
- **Multi-subject Teacher Builder & live rich previews (`teacher-builder-v2`):** Upgraded dev-only `#/teacher` to full Vietnamese UI with automatic path-based subject inference (`exercise/<subject>/*.json`), 5 cascading filters (`Môn học`, `Dạng câu hỏi`, `Chủ đề`, `Chủ đề con`, `Tìm kiếm`), live `<RichContent />` question previews with expandable detail cards, live points/type summaries, and `version: 2` test export/save with verified zero production bundle leakage.
- **Zen CBT UI foundation & `Be Vietnam Pro` typography (`ui-foundation`):** Switched typography globally to **Be Vietnam Pro** (removing `Fraunces` and `IBM Plex Sans`), replaced translucent glass cards and radial mesh gradients with solid high-contrast Light/Dark semantic tokens (`--ok*`, `--bad*`, `--warn*`, `--focus-ring`), upgraded `Button`/`Card`/`Pill`, added an accessible `ProgressBar` primitive, and introduced decoupled `useShellFocusMode` shell collapse in `AppShell`.
- **Zen CBT student exam experience (`exam-zen-ui`):** Revamped `AccessGate` and `ExamIntro` with a responsive 2×2 / 4-column stat grid; collapsed outer navigation during active exam taking into a unified sticky top exam bar with an edge-to-edge live progress bar; centered the question reading lane (`max-w-3xl`); distinguished `Đúng` (Emerald + check icon) and `Sai` (Rose + X icon) toggles with accented MCQ/Multi-Select states and desktop shortcut keycaps (`1`–`9`); and moved `QuestionPalette` into an accessible `role="dialog"` bottom-sheet drawer toggled from a sticky bottom navigation dock.
- **Scorecard visual diagnostics & dark-mode print (`scorecard-ui`):** Added an SVG circular `ScoreRing` (thang 10), performance badges, pure `scorecardAnalytics.ts` topic/subject accuracy breakdown bars (auto-grouped from `result.items` with zero schema changes), semantic review filter tabs, color-coded review cards, and `@media print` CSS token resets so dark-mode scorecards print cleanly.
- **Dev-only Teacher Studio publish dock (`teacher-studio-ui`):** Revamped `TeacherBuilder`, `TestMetadataForm`, `QuestionPicker`, and `BankQuestionCard` with Zen surfaces, Light/Dark contrast-safe controls, and a sticky bottom publish dock (`Đã chọn` count, `tabular-nums` total points, readiness pill, save feedback, `Tải JSON`, `Lưu vào public/tests/`, `Mở xem trước`) while maintaining zero production bundle leakage.
- **Architecture Decision Records (`ADR-005`–`ADR-009`):** Documented the rich-content rendering/sanitization pipeline (and lazy Mermaid + `jsdom` choice), the backward-compatible multi-type question union, MOET 2025 weighted grading with `azota-exam-v2` storage, route-level code splitting with vendor chunking, and the V3 Zen CBT UI system with decoupled shell focus mode.
- **CI security audit & UI/middleware regression tests:** Added `npm audit --audit-level=high` to `.github/workflows/deploy.yml`, expanded `tsconfig.json` to type-check `dev/` and `vite.config.ts`, and added tests covering `TestRunner` keyboard shortcuts & timer auto-submit, `MermaidDiagram` dark-mode re-rendering & unmount cancellation, and `saveTestMiddleware` symlink rejection.

### Changed
- Organized existing English grammar banks under `exercise/english/*.json` (contents unchanged; flat `exercise/*.json` remains supported) and enforced unique `options` on both `mcq` and `multi_select`.
- Lazy-loaded `TestRunner` at the route boundary and split stable vendor chunks (`react-vendor`, `katex-vendor`, `rich-markdown`), cutting initial `#/` JS from `657.28 kB` (`199.47 kB` gzip) to `191.96 kB` (`62.02 kB` gzip) with zero chunk-size warnings.
- Consolidated duplicated question-type label switches and object guards into `questionValidation.ts`, shared modal keyboard/focus-trap logic into `useModalDialog.ts` (avoiding closed-drawer recalculations in `QuestionPalette`), deduplicated MCQ/Multi-Select option button rendering in `QuestionAnswerInput`, added a native `"bad"` tone to `ProgressBar`, precomputed searchable bank text in `QuestionPicker`, and split `katex/dist/katex.min.css` out of global `index.css` into `RichContent.tsx` (cutting `#/` initial render-blocking CSS from `58.64 kB` / `14.53 kB` gzip to `29.22 kB` / `6.38 kB` gzip).

### Fixed
- Fixed incomplete `@media print` semantic token resets in Dark Mode (`--ok*`, `--bad*`, `--warn*`, `--shadow`, `--focus-ring`) and unified clamped 2-decimal score formatting (`formatClampedScoreOutOf10`) across `ScoreRing` and `ExamScorecard`.
- Prevented `QuestionId` collisions on `multi_select` and `true_false` questions sharing generic prompt stems by hashing normalized options/statement texts (keeping V1 `mcq` IDs unchanged) and surfacing a `ParseIssue` warning when `teacherBank.ts` skips duplicate IDs.
- Enforced a `0.0001` minimum on question `points` so very small decimal weights cannot round `maxPoints` to `0` and invalidate saved results on reload.
- Fixed `$...$` / `\[...\]` parsing around unmatched multi-backtick runs and escaped backslashes (`\\`), fixed $O(N^2)$ line slicing in `protectCodeRegions()`, and stopped `QuestionPicker` from slicing LaTeX formulas mid-expression in the selected-questions sidebar.

### Security
- Hardened `richContent.ts` against control-character URL obfuscation, `<img srcset>`, SVG `<a xlink:href>` / `<feImage>`, unsafe inline CSS (`url()`, `@import`, `expression()`, `position: fixed/sticky`, non-KaTeX `position: absolute`), placeholder sentinel collisions, and unbounded KaTeX macro expansion (`trust: false`, `maxExpand: 200`, `maxSize: 100`).
- Tightened `examStorage.ts` validation of submitted records to require integer counts and `totalQuestions === items.length`.

### Removed
- Removed unused `babel-plugin-react-dev-locator` dev dependency, unused `validateQuestion`/`hasMermaidBlock` exports, and unused NDJSON fallback parsing in `questionValidation.ts`.

## [1.0.0] - 2026-12-18

### Added
- **Link-isolated student tests (`#/t/<token>`):** Students open assigned tests via direct links or test codes at `#/` (`AccessGate`) without any public catalog of other tests.
- **Azota-style exam experience:** One-question-at-a-time layout with a numbered navigator palette (`1..N`), review flagging, keyboard shortcuts (`1`–`4`, `←`/`→`, `F`), optional drift-free countdown timer (`ExamTimer`), submit-all-at-once confirmation dialog, and 10-point Azota scorecard with print/PDF and clipboard summary copy.
- **Resilient browser draft persistence:** In-progress answers, shuffled question/option order, flags, and deadlines survive page refreshes per test token (`localStorage`), with automatic timeout submission and a warning banner if browser storage is unavailable.
- **Dev-only Teacher Test Builder (`#/teacher`):** Localhost composer reading `exercise/*.json` with category/subcategory/search filtering, manual picking or random sampling, reordering, unguessable token generation, one-click save to `workspace/public/tests/<token>.json` with instant preview, and JSON download fallback.
- **Automated CI quality gates:** GitHub Pages deploy workflow now runs strict TypeScript checks, ESLint, and Vitest (unit, middleware security, and JSON bank/test schema validation) before publishing.
- **Architecture Decision Records (`ADR-001`–`ADR-004`):** Documented static delivery, dev-only isolation, exam grading/storage, and native `hashchange` routing.

### Changed
- Replaced `react-router-dom` with a zero-dependency native `hashchange` router (`useHashRoute`), reducing the production JS bundle to `229.65 kB` (`70.37 kB` gzipped).
- Moved Google Fonts from CSS `@import` to `preconnect` + weight-trimmed `<link>` tags in `index.html`.
- Enabled TypeScript `"strict": true` and upgraded Vitest to `^4.1.12`.

### Security
- Hardened dev-only `POST /__dev/save-test` middleware with loopback `Host`/`Origin`/`Sec-Fetch-Site` checks, `application/json` content-type enforcement, `1 MB` payload cap, symlink-safe path confinement, and shared `parseTestDefinition()` validation.
- Validated all untrusted `localStorage` drafts, submitted results, theme values, and exam store mutations at boundaries.
- Disabled public production source maps, added `referrer="no-referrer"`, and resolved all `npm audit` vulnerabilities (`0` across production and dev dependencies).

### Removed
- Retired legacy open Grammar Revision Workbook pages, stores, bundled `core-grammar.json`, unused template assets, and obsolete `.trae/` documents so `exercise/*.json` never ships in production builds.
