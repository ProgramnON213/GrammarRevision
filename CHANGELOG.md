# Changelog

All notable user-facing changes to the Azota-Style Test Platform are documented here.

## [Unreleased]

### Added
- **Rich academic content renderer (`rich-content`):** Added XSS-safe `<RichContent />` and `<MermaidDiagram />` components supporting Markdown, responsive GFM tables, KaTeX LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), `mhchem` chemistry equations (`\ce{...}`, `\pu{...}`), static images, sanitized inline SVG, and strictly lazy-loaded Mermaid diagrams with Light/Dark theme and print styling.
- **Multi-type & multi-subject question contract (`test-package-v2`):** Extended the `Question` schema into a backward-compatible discriminated union supporting single-choice (`mcq`), multi-select (`multi_select`), and Vietnamese `"Đúng Sai"` (`true_false` with auto-assigned `a/b/c/d` statement IDs), optional `subject` and per-question `points`, `TestDefinition` `version: 1 | 2`, and recursive `exercise/<subject>/*.json` validation.
- **Multi-subject sample banks & V2 test fixture:** Added sample Vietnamese Math (`exercise/math/ham-so-va-hinh-hoc.json`) and Chemistry (`exercise/chemistry/hoa-hoc-co-ban.json`) banks plus `workspace/public/tests/sample-multi-subject.json`.
- **Architecture Decision Records (`ADR-005`–`ADR-006`):** Documented the rich-content rendering/sanitization pipeline (and lazy Mermaid + `jsdom` choice) and the backward-compatible multi-type question union.

### Changed
- Organized existing English grammar banks under `exercise/english/*.json` (contents unchanged; flat `exercise/*.json` remains supported) and enforced unique `options` on both `mcq` and `multi_select`.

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
