# Grammar Revision — Azota-Style Test Platform

A static, link-isolated English grammar testing web app hosted on GitHub Pages. Students only access individual tests through direct links (`#/t/<token>`), while teachers compose tests locally from `exercise/*.json` in dev mode.

> **Revamp Status:** V1 complete (`test-package`, `exam-runner`, and dev-only `teacher-builder`). See [spec/capability-map.md](spec/capability-map.md) for the module specs and architecture.

## Project Map

- **Context & Specifications**
  - `.agents/AGENTS.md` — Project-wide rules, invariants, commands, and boundaries (Level 1 context)
  - `spec/capability-map.md` — Approved module boundaries and build order (Level 2 context)
  - `spec/SPEC-*.md` — Per-module specifications
  - `tasks/` — Implementation plans (`plan.md`) and task checklists (`todo.md`)
- **Question Banks & Published Tests**
  - `exercise/` — Authoritative teacher question banks (JSON arrays of `Question`; never bundled into production)
  - `workspace/public/tests/` — Published static test packages (`<token>.json`) fetched dynamically at runtime
- **Frontend Application (`workspace/`)**
  - `src/types/` — Domain types (`grammar.ts`, `test.ts`)
  - `src/utils/` — Pure validation, test loading, grading, and persistence helpers + Vitest unit tests
  - `src/stores/` — Zustand stores
  - `src/components/ui/` — Shared UI primitives (`Button`, `Card`, `Pill`)
  - `src/pages/` — Route views (`AccessGate`, `TestRunner`, dev-only `TeacherBuilder`)

## Tech Stack

- React 18, TypeScript 5, Vite 6, Zustand 5, React Router DOM 7 (`HashRouter`)
- Tailwind CSS 3, Lucide React
- Vitest 2, ESLint 9

## Commands

Run from `workspace/`:

```bash
npm install         # Install dependencies
npm run dev         # Start local dev server (includes dev-only #/teacher builder)
npm run check       # TypeScript check (tsc -b --noEmit)
npm run lint        # ESLint check
npm run test        # Run Vitest unit tests
npm run test:watch  # Watch mode for unit tests
npm run build       # Type-check and build production static bundle to workspace/dist
```
