# Grammar Revision — Azota-Style Test Platform

A static, link-isolated English grammar testing web app deployed on GitHub Pages. Students only access individual tests through direct links (`#/t/<token>`), while teachers compose tests locally from `exercise/*.json` in Vite dev mode (`#/teacher`).

## Quick Start

```bash
cd workspace
npm install
npm run dev
```

Once the dev server is running (default `http://localhost:5173/`):
- **Student Access Gate:** `#/` (enter a test code or paste a full `#/t/<token>` link)
- **Sample Test:** `#/t/sample-past-simple` (fetches `workspace/public/tests/sample-past-simple.json`)
- **Teacher Test Builder (dev-only):** `#/teacher` (loads `exercise/*.json`, saves directly to `workspace/public/tests/<token>.json` via `POST /__dev/save-test`, and previews immediately at `#/t/<token>`)

To publish a newly created test to GitHub Pages, commit `workspace/public/tests/<token>.json` and push to `main` (`.github/workflows/deploy.yml`).

## Commands

Run all commands from `workspace/`:

| Command | Description |
|---------|-------------|
| `npm install` | Install frontend and dev tooling dependencies |
| `npm run dev` | Start Vite dev server (enables `#/teacher` and `POST /__dev/save-test`) |
| `npm run check` | TypeScript strict type-check (`tsc -b --noEmit`) |
| `npm run lint` | Run ESLint across `workspace/` |
| `npm run test` | Run Vitest unit, middleware security, and JSON bank schema tests |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run build` | Type-check and build production static bundle to `workspace/dist/` (strips `#/teacher` and `exercise/*.json`) |
| `npm run preview` | Preview the built production bundle locally |

## Architecture & Decisions

The platform is organized into three modules — `test-package`, `exam-runner`, and dev-only `teacher-builder` — documented in [spec/capability-map.md](spec/capability-map.md). Key design trade-offs and security boundaries are recorded as Architecture Decision Records:

- [ADR-001: Static Link-Isolated Test Delivery on GitHub Pages](docs/decisions/ADR-001-static-link-isolated-test-delivery.md) — Hash URLs, per-token static JSON fetches, zero public catalog, SPA fallback handling, and capability-URL limits.
- [ADR-002: Dev-Only Teacher Builder and Production Bundle Isolation](docs/decisions/ADR-002-dev-only-teacher-builder-and-bundle-isolation.md) — `import.meta.env.DEV` tree-shaking, `command === "serve"` gating, and hardened `POST /__dev/save-test` middleware.
- [ADR-003: Client-Side Azota Exam Engine, Grading, and Persistence](docs/decisions/ADR-003-azota-exam-session-grading-and-storage.md) — 10-point Azota scoring, deterministic FNV-1a question IDs, drift-free `ExamTimer`, and validated per-token `localStorage`.
- [ADR-004: Native `hashchange` Router](docs/decisions/ADR-004-native-hashchange-router.md) — Replacing `react-router-dom` with a lightweight `useHashRoute` hook (`-39 kB` raw / `-13.7 kB` gzip).

## Project Map

- **Context, Specs & Decisions**
  - `.agents/AGENTS.md` — Project-wide rules, invariants, commands, and boundaries (Level 1 context)
  - `docs/decisions/` — Architecture Decision Records (`ADR-001`–`ADR-004`)
  - `spec/capability-map.md` — Approved module boundaries and build order (Level 2 context)
  - `spec/SPEC-*.md` — Per-module specifications (`test-package`, `exam-runner`, `teacher-builder`)
  - `tasks/` — Implementation plans (`plan.md`) and task checklists (`todo.md`)
- **Question Banks & Published Tests**
  - `exercise/` — Authoritative teacher question banks (JSON arrays of `Question`; never bundled into production)
  - `workspace/public/tests/` — Published static test packages (`<token>.json`) fetched dynamically at runtime
- **Frontend Application (`workspace/`)**
  - `dev/` — Dev-only Node middleware (`saveTestMiddleware.ts` + `saveTestMiddleware.test.ts`; never bundled into production)
  - `src/types/` — Shared domain types (`grammar.ts`, `test.ts`)
  - `src/utils/` — Pure validation, test loading, grading, storage, and builder utilities + colocated Vitest suites
  - `src/hooks/` — Reusable hooks (`useHashRoute.ts`, `useTheme.ts`, `useCopyFeedback.ts` + colocated Vitest suites)
  - `src/stores/` — Zustand exam state machine (`useExamStore.ts` + `.test.ts`)
  - `src/components/ui/` — Shared UI primitives (`Button`, `Card`, `Pill`)
  - `src/components/exam/` — Student exam UI (`ExamIntro`, `ExamTimer`, `QuestionPalette`, `SubmitConfirmDialog`, `ExamScorecard`)
  - `src/components/teacher/` — Dev-only builder UI (`TestMetadataForm`, `QuestionPicker`)
  - `src/pages/` — Route views (`AccessGate`, `TestRunner`, dev-only `TeacherBuilder`)

## Tech Stack

- React 18, TypeScript 5 (`"strict": true`), Vite 6, Zustand 5, native `hashchange` routing (`useHashRoute`)
- Tailwind CSS 3, Lucide React
- Vitest 4, ESLint 9
