# Implementation Plan: `exam-runner` — V1

Source spec: `spec/SPEC-exam-runner.md`

## Overview

Replace the open Grammar Revision Workbook with the Azota-style link-isolated student exam experience (`#/` Access Gate + `#/t/:token` Test Runner). Build the pure grading, shuffling, and per-token `localStorage` persistence engine first using TDD, layer the Zustand state machine and Azota UI components on top, and retire all legacy workbook pages and eager `exercise/*.json` bundle imports.

## Architecture Decisions

- **Pure engine + injectable storage (`examSession.ts`, `examStorage.ts`):** Keep grading, deterministic shuffling, timer formatting, and `localStorage` serialization pure and testable in Vitest's Node environment without requiring `jsdom`.
- **10-point Azota score + raw count:** Display `scoreOutOf10` (rounded cleanly to at most 2 decimals, e.g., `8.0 / 10` or `6.67 / 10`) alongside raw count (`4 / 5`).
- **Drift-free persisted countdown:** Persist `endsAt` (ISO timestamp) in `azota-exam-v1:<token>` when a timed exam starts; compute remaining time from `Date.parse(endsAt) - Date.now()` so tab backgrounding and reloads never reset or drift the timer. Expired drafts auto-submit immediately upon reload.
- **1-question-at-a-time Azota layout:** Pair a focused single-question view (`Previous / Next`, `1–4` / `←` / `→` / `f` keyboard shortcuts, flag toggle) with a responsive numbered Question Navigator Palette (`1..N`). Never reveal correctness prior to `phase === "submitted"`.
- **Safe cutover & legacy retirement:** Build and verify the new routes first, then remove deprecated workbook files and `workspace/src/data/core-grammar.json` in a dedicated final task so every commit compiles and passes tests.

## Dependency Graph

```text
test-package (implemented)
  ├── Task 1: examSession.ts + examSession.test.ts
  └── Task 2: examStorage.ts + examStorage.test.ts
                │
                ▼
      Task 3: useExamStore.ts + useExamStore.test.ts
                │
        ┌───────┴───────┐
        ▼               ▼
  Task 4: AppShell,   Task 5: components/exam/*
  index.css,          (ExamIntro, QuestionPalette,
  AccessGate          SubmitConfirmDialog, ExamScorecard)
        └───────┬───────┘
                ▼
      Task 6: TestRunner.tsx + App.tsx routing
                │
                ▼
      Task 7: Retire legacy workbook files + migrate questionValidation.test.ts + bundle leak verification
```

## Task List

See `tasks/todo.md` for full acceptance criteria, verification commands, and file scopes.

### Phase 1: Pure Exam Engine & State Machine
- [x] Task 1: Implement pure grading, shuffling, timer, and summary utilities (`examSession.ts`)
- [x] Task 2: Implement per-token `localStorage` persistence (`examStorage.ts`)
- [x] Task 3: Implement Zustand exam state machine (`useExamStore.ts`)

### Checkpoint: Core Exam Engine
- [x] All unit tests (`examSession`, `examStorage`, `useExamStore`) pass and `npm run check` succeeds

### Phase 2: Student UI & Routing
- [x] Task 4: Revamp `AppShell`, add print CSS, and build `AccessGate` (`#/`)
- [x] Task 5: Build Azota exam UI components (`ExamIntro`, `QuestionPalette`, `SubmitConfirmDialog`, `ExamScorecard`)
- [x] Task 6: Build `TestRunner` (`#/t/:token`) and rewire `App.tsx` routes

### Checkpoint: UI & Routing Integrated
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` pass

### Phase 3: Legacy Retirement & Verification
- [x] Task 7: Migrate `questionValidation.test.ts`, remove legacy workbook files and `core-grammar.json`, and verify zero-leak production bundle

### Checkpoint: Module Complete
- [x] Full verification suite (`test`, `check`, `lint`, `build`) passes
- [x] `workspace/dist/assets/*.js` contains zero `exercise/*.json` content
- [x] Runtime browser check verifies `#/`, `#/t/sample-past-simple`, reload resume, submit/scorecard, and `#/t/does-not-exist`

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Corrupted or stale `localStorage` draft after teacher edits a test's questions | Med (crashes or orphaned answers on reload) | Validate stored `questionOrder` against current `LoadedTest` question IDs in `examStorage.ts`; safely fall back to clean `intro` state on mismatch |
| Timer drift or reload exploit on timed exams | Med (student gets extra time on refresh) | Anchor timer to persisted `endsAt` ISO timestamp and auto-submit immediately if `Date.now() >= Date.parse(endsAt)` on reload |
| Double-submit race between countdown timer and manual submit button | Low (duplicate attempt increment) | Guard `submitExam()` in `useExamStore` so it is strictly a no-op unless `phase === "taking"` |
| Residual legacy import pulling `exercise/*.json` into production bundle | High (breaks isolation invariant) | Delete `grammarBank.ts`, `useGrammarStore.ts`, `core-grammar.json`, and inspect built `dist/assets/*.js` in Task 7 |

## Open Questions

None.
