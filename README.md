# Azota-Style Multi-Subject Test Platform

A static, link-isolated Vietnamese multi-subject testing web app deployed on GitHub Pages (originally built for English grammar revision and evolved in V2 to support multiple subjects, rich academic content, and three auto-graded question types: single-choice MCQ, multi-select MCQ, and Vietnamese `"Đúng / Sai"` with MOET 2025 progressive scoring). Students only access individual tests through direct links (`#/t/<token>`), while teachers compose tests locally from `exercise/<subject>/*.json` in Vite dev mode (`#/teacher`).

## Quick Start

```bash
cd workspace
npm install
npm run dev
```

Once the dev server is running (default `http://localhost:5173/`):
- **Student Access Gate:** `#/` (enter a test code or paste a full `#/t/<token>` link)
- **Sample Tests:**
  - `#/t/sample-past-simple` (V1 English MCQ sample: `workspace/public/tests/sample-past-simple.json`)
  - `#/t/sample-multi-subject` (V2 Math/Chemistry multi-type & rich-content sample: `workspace/public/tests/sample-multi-subject.json`)
- **Teacher Test Builder (dev-only):** `#/teacher` (loads `exercise/**/*.json`, saves directly to `workspace/public/tests/<token>.json` via `POST /__dev/save-test`, and previews immediately at `#/t/<token>`)

To publish a newly created test to GitHub Pages, commit `workspace/public/tests/<token>.json` and push to `main` (`.github/workflows/deploy.yml`).

## Commands

Run all commands from `workspace/`:

| Command | Description |
|---------|-------------|
| `npm install` | Install frontend and dev tooling dependencies |
| `npm run dev` | Start Vite dev server (enables `#/teacher` and `POST /__dev/save-test`) |
| `npm run check` | TypeScript strict type-check (`tsc -b --noEmit` across `src/`, `dev/`, and `vite.config.ts`) |
| `npm run lint` | Run ESLint across `workspace/` |
| `npm run test` | Run Vitest unit, component, middleware security, and JSON bank schema tests |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run build` | Type-check and build production static bundle to `workspace/dist/` (strips `#/teacher` and `exercise/**/*.json`, code-splits `TestRunner` and vendor chunks) |
| `npm run preview` | Preview the built production bundle locally |
| `npm audit --audit-level=high` | Check committed `package-lock.json` for high/critical vulnerabilities (also enforced in CI) |

## Architecture & Decisions

The platform is organized into modular capabilities documented in [spec/capability-map.md](spec/capability-map.md) (V1: `test-package`, `exam-runner`, dev-only `teacher-builder`; V2: `rich-content`, `test-package-v2`, `exam-runner-v2`, `teacher-builder-v2`; V3 — Zen CBT UI Revamp, all implemented: `ui-foundation`, `exam-zen-ui`, `scorecard-ui`, `teacher-studio-ui`). Key design trade-offs and security boundaries are recorded as Architecture Decision Records:

- [ADR-001: Static Link-Isolated Test Delivery on GitHub Pages](docs/decisions/ADR-001-static-link-isolated-test-delivery.md) — Hash URLs, per-token static JSON fetches, zero public catalog, SPA fallback handling, and capability-URL limits.
- [ADR-002: Dev-Only Teacher Builder and Production Bundle Isolation](docs/decisions/ADR-002-dev-only-teacher-builder-and-bundle-isolation.md) — `import.meta.env.DEV` tree-shaking, `command === "serve"` gating, and hardened `POST /__dev/save-test` middleware.
- [ADR-003: Client-Side Azota Exam Engine, Grading, and Persistence](docs/decisions/ADR-003-azota-exam-session-grading-and-storage.md) — 10-point Azota scoring, deterministic FNV-1a question IDs, drift-free `ExamTimer`, and validated per-token `localStorage`.
- [ADR-004: Native `hashchange` Router](docs/decisions/ADR-004-native-hashchange-router.md) — Replacing `react-router-dom` with a lightweight `useHashRoute` hook (`-39 kB` raw / `-13.7 kB` gzip).
- [ADR-005: Client-Side Rich-Content Rendering Pipeline with KaTeX/mhchem, DOMPurify, and Lazy Mermaid](docs/decisions/ADR-005-rich-content-pipeline-and-lazy-mermaid.md) — Placeholder-protected LaTeX + `mhchem` before `marked` GFM parsing, unified `DOMPurify` XSS boundary for HTML/MathML/SVG, dynamic-only Mermaid loading, and `jsdom` test rationale.
- [ADR-006: Backward-Compatible Multi-Type Question Union and Nested Subject Banks](docs/decisions/ADR-006-backward-compatible-multi-type-question-schema.md) — Discriminated union (`mcq`, `multi_select`, `true_false`), zero-edit V1 compatibility, stable MCQ IDs, `TestVersion = 1 | 2`, and recursive `exercise/<subject>/*.json` banks.
- [ADR-007: Multi-Type MOET 2025 Weighted Grading and `azota-exam-v2` Storage](docs/decisions/ADR-007-multi-type-moet-grading-and-storage-v2.md) — Discriminated `StudentAnswer`, MOET 2025 progressive Đúng/Sai scoring (`0/10/25/50/100%`), weighted 10-point normalization with V1 parity, canonical Đúng/Sai ordering, and `azota-exam-v2:<token>` validation.
- [ADR-008: Route-Level Code Splitting and Vendor Chunking](docs/decisions/ADR-008-route-code-splitting-and-vendor-chunking.md) — Lazy `TestRunner` loading and Rollup `manualChunks` (`react-vendor`, `katex-vendor`, `rich-markdown`), cutting `#/` initial JS by `-68.9%` gzip (`199.47 kB` -> `62.02 kB`) with zero `> 500 kB` chunk warnings.
- [ADR-009: Zen CBT UI System, Be Vietnam Pro Typography, and Decoupled Shell Focus Mode](docs/decisions/ADR-009-zen-cbt-ui-system-and-decoupled-focus-mode.md) — Solid high-contrast Light/Dark semantic tokens, global `Be Vietnam Pro` typography, decoupled `useShellFocusMode` context, on-demand `QuestionPalette` drawer, pure scorecard analytics with dark-mode print reset, and dev-only sticky publish dock.

## Project Map

- **Context, Specs & Decisions**
  - `.agents/AGENTS.md` — Project-wide rules, invariants, commands, and boundaries (Level 1 context)
  - `docs/decisions/` — Architecture Decision Records (`ADR-001`–`ADR-009`)
  - `spec/capability-map.md` — Approved module boundaries and build order (Level 2 context)
  - `spec/SPEC-*.md` — Per-module specifications and V2/V3 delta specs
  - `tasks/` — Implementation plans (`plan.md`) and task checklists (`todo.md`)
- **Question Banks & Published Tests**
  - `exercise/<subject>/*.json` — Authoritative teacher question banks (`english/`, `math/`, `chemistry/`, plus flat fallback; never bundled into production)
  - `workspace/public/tests/` — Published static test packages (`<token>.json`) fetched dynamically at runtime
- **Frontend Application (`workspace/`)**
  - `dev/` — Dev-only Node middleware (`saveTestMiddleware.ts` + `saveTestMiddleware.test.ts`; never bundled into production)
  - `src/types/` — Shared domain types (`grammar.ts`, `test.ts`)
  - `src/utils/` — Pure validation, test loading, rich-content sanitization, lazy Mermaid rendering, grading, scorecard analytics (`scorecardAnalytics.ts`), storage, and builder utilities + colocated Vitest suites
  - `src/hooks/` — Reusable hooks (`useHashRoute.ts`, `useTheme.ts`, `useCopyFeedback.ts`, `useShellFocusMode.ts`, `useModalDialog.ts` + colocated Vitest suites)
  - `src/stores/` — Zustand exam state machine (`useExamStore.ts` + `.test.ts`)
  - `src/components/ui/` — Shared UI primitives (`Button`, `Card`, `Pill`, `ProgressBar`)
  - `src/components/rich/` — XSS-safe `<RichContent />` and lazy-loaded `<MermaidDiagram />` components
  - `src/components/exam/` — Student exam UI (`ExamIntro`, `ExamTimer`, `QuestionAnswerInput`, `QuestionPalette`, `SubmitConfirmDialog`, `ScoreRing`, `ExamScorecard`, `ScorecardReviewItem`)
  - `src/components/teacher/` — Dev-only builder UI (`TestMetadataForm`, `QuestionPicker`, `BankQuestionCard`)
  - `src/pages/` — Route views (`AccessGate`, `TestRunner`, dev-only `TeacherBuilder`)

## Tech Stack

- React 18, TypeScript 5 (`"strict": true`), Vite 6, Zustand 5, native `hashchange` routing (`useHashRoute`)
- Tailwind CSS 3, Lucide React
- KaTeX (+ `mhchem`), `marked`, `DOMPurify`, lazy-loaded `mermaid`
- Vitest 4 (`jsdom` for DOM/XSS suites), ESLint 9
