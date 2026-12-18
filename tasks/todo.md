# Task Checklist: `exam-runner` — V1

Source plan: `tasks/plan.md` | Source spec: `spec/SPEC-exam-runner.md`

---

## Task 1: Implement pure grading, shuffling, timer, and summary utilities (`examSession.ts`)

**Description:** Using TDD, implement pure helpers for preparing exam question/option order, grading submitted answers (10-point Azota score + raw count), formatting remaining timer and elapsed duration, and generating a plain-text scorecard summary for clipboard copy.

**Acceptance criteria:**
- [x] `workspace/src/utils/examSession.ts` exports `ExamResult`, `GradedQuestion`, `SubmitReason`, `prepareExamOrder`, `gradeExam`, `formatScoreOutOf10`, `formatRemainingTime`, `formatDuration`, and `formatSummaryText`.
- [x] `gradeExam` computes exact `correctCount`, `totalQuestions`, and `scoreOutOf10` (`(correctCount / totalQuestions) * 10` rounded to 2 decimal places) with unanswered questions marked `chosen: null, correct: false`.
- [x] `prepareExamOrder` preserves original order when shuffle flags are `false` and deterministically shuffles with an injectable RNG when `true`, never dropping or duplicating items.
- [x] `workspace/src/utils/examSession.test.ts` covers all functions and edge cases.

**Verification:**
- [x] Tests pass: `npm run test -- examSession` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)

**Dependencies:** None

**Files likely touched:**
- `workspace/src/utils/examSession.ts`
- `workspace/src/utils/examSession.test.ts`

**Estimated scope:** Small (2 files)

---

## Task 2: Implement per-token `localStorage` persistence (`examStorage.ts`)

**Description:** Using TDD, implement defensive browser storage helpers keyed strictly by `azota-exam-v1:<token>` to save/load in-progress drafts and submitted results, safely ignoring corrupted JSON or drafts whose question IDs no longer match the loaded test.

**Acceptance criteria:**
- [x] `workspace/src/utils/examStorage.ts` exports `ExamDraftRecord`, `ExamSubmittedRecord`, `StoredExamState`, `getExamStorageKey`, `loadStoredExam`, `saveStoredExam`, and `clearStoredExam`.
- [x] Rejects/ignores invalid JSON, mismatched tokens, unknown version, or `in_progress` drafts whose `questionOrder` does not match the test's current question IDs.
- [x] Safely handles storage access errors (e.g., private browsing quota/security errors) without throwing.
- [x] `workspace/src/utils/examStorage.test.ts` covers round-trip, token isolation, corruption recovery, and stale-question invalidation using an in-memory `Storage` fake.

**Verification:**
- [x] Tests pass: `npm run test -- examStorage` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)

**Dependencies:** Task 1

**Files likely touched:**
- `workspace/src/utils/examStorage.ts`
- `workspace/src/utils/examStorage.test.ts`

**Estimated scope:** Small (2 files)

---

## Task 3: Implement Zustand exam state machine (`useExamStore.ts`)

**Description:** Using TDD, build `useExamStore` managing test loading (`loadTestByToken`), draft resume, expired-timer auto-submit on load, answer selection, flagging, navigation, idempotent submission, and retake gating (`settings.allowRetake`).

**Acceptance criteria:**
- [x] `workspace/src/stores/useExamStore.ts` implements `loadTest`, `startExam`, `selectAnswer`, `toggleFlag`, `goToQuestion`, `goNext`, `goPrev`, `submitExam`, `retakeExam`, and `reset`.
- [x] Persists every answer, flag, and index change to `examStorage` during `taking`, and persists the graded result on `submitExam`.
- [x] Loading a test with an expired `in_progress` draft (`now >= endsAt`) auto-submits immediately with `reason: "timeout"` and `submittedAt: endsAt`.
- [x] `retakeExam()` is a strict no-op when `test.settings.allowRetake === false`.
- [x] `workspace/src/stores/useExamStore.test.ts` verifies all lifecycle transitions, expired draft auto-submit, double-submit idempotency, and retake locking.

**Verification:**
- [x] Tests pass: `npm run test -- useExamStore` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)

**Dependencies:** Task 1, Task 2

**Files likely touched:**
- `workspace/src/stores/useExamStore.ts`
- `workspace/src/stores/useExamStore.test.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Core Exam Engine (After Tasks 1–3)
- [x] `npm run test` passes (`testPackage`, `questionBanks`, `grammarBank`, `examSession`, `examStorage`, `useExamStore`)
- [x] `npm run check` passes with zero errors

---

## Task 4: Revamp `AppShell`, add print CSS, and build `AccessGate` (`#/`)

**Description:** Replace the 5-link workbook sidebar in `AppShell.tsx` with a minimalist top header (brand + theme toggle), add clean `@media print` rules in `index.css`, and create the centered `#/` `AccessGate` page accepting raw tokens, hash routes, or full URLs.

**Acceptance criteria:**
- [x] `workspace/src/components/AppShell.tsx` has no workbook navigation links (`Library`, `Practice`, `Review`, `Progress`, `Settings`), preserving theme toggle and responsive padding.
- [x] `workspace/src/pages/AccessGate.tsx` accepts a test code or full test link, validates via `extractTokenFromInput()`, navigates to `buildTestHashPath(token)` on submit, and displays inline validation feedback on invalid input.
- [x] `workspace/src/index.css` includes minimal `@media print` styling (`no-print` utility) for clean scorecard printing.

**Verification:**
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)

**Dependencies:** None

**Files likely touched:**
- `workspace/src/components/AppShell.tsx`
- `workspace/src/pages/AccessGate.tsx`
- `workspace/src/index.css`

**Estimated scope:** Small (3 files)

---

## Task 5: Build Azota exam UI components (`components/exam/*`)

**Description:** Create the four focused presentation components for the exam lifecycle: `ExamIntro` (rules + conditional required name input), `QuestionPalette` (Azota numbered navigator grid with current/answered/flagged/unanswered states), `SubmitConfirmDialog` (accessible confirmation warning on unanswered/flagged items), and `ExamScorecard` (10-point score + raw count, Copy Summary, Print/PDF, conditional Retake, and conditional Review tabs).

**Acceptance criteria:**
- [x] `ExamIntro.tsx` blocks starting until a non-empty student name is entered when `requireStudentName` is `true`, and hides the name field when `false`.
- [x] `QuestionPalette.tsx` renders buttons `1..N` with distinct accessible styles and `aria-current="step"` for current, answered, flagged, and unanswered states.
- [x] `SubmitConfirmDialog.tsx` displays answered, unanswered, and flagged counts and supports Escape/Cancel and Confirm actions.
- [x] `ExamScorecard.tsx` displays 10-point score + raw count (no percentage), Copy Summary with feedback, Print/Save PDF (`window.print()`), Retake button only when `allowRetake === true`, and `All / Incorrect / Correct` review tabs only when `showExplanations === true`.

**Verification:**
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)

**Dependencies:** Task 1

**Files likely touched:**
- `workspace/src/components/exam/ExamIntro.tsx`
- `workspace/src/components/exam/QuestionPalette.tsx`
- `workspace/src/components/exam/SubmitConfirmDialog.tsx`
- `workspace/src/components/exam/ExamScorecard.tsx`

**Estimated scope:** Medium (4 files)

---

## Task 6: Build `TestRunner` (`#/t/:token`) and rewire `App.tsx` routes

**Description:** Implement `TestRunner.tsx` orchestrating test loading, error cards, intro, single-question Azota taking screen (countdown timer, keyboard shortcuts `1–4` / `←` / `→` / `f`, flag toggle, palette, submit confirmation), and scorecard; update `App.tsx` to serve only `/`, `/t/:token`, and `* -> /`.

**Acceptance criteria:**
- [x] `workspace/src/pages/TestRunner.tsx` renders loading, typed error states (`INVALID_TOKEN`, `NOT_FOUND`, `NETWORK_ERROR` with Retry, `INVALID_SCHEMA`), `ExamIntro`, the 1-question-at-a-time exam workspace (zero instant answer feedback), and `ExamScorecard`.
- [x] Countdown timer ticks smoothly from `endsAt - Date.now()`, highlights in warning color under 60s, and calls `submitExam("timeout")` at `0`.
- [x] Keyboard shortcuts (`1`–`4`, `ArrowLeft`, `ArrowRight`, `f`) work during `taking` and are disabled when typing in inputs or when `SubmitConfirmDialog` is open.
- [x] `workspace/src/App.tsx` uses `HashRouter` with routes `/`, `/t/:token`, and `*` redirecting to `/`.

**Verification:**
- [x] Tests pass: `npm run test` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)
- [x] Build succeeds: `npm run build` (from `workspace/`)

**Dependencies:** Task 3, Task 4, Task 5

**Files likely touched:**
- `workspace/src/pages/TestRunner.tsx`
- `workspace/src/App.tsx`

**Estimated scope:** Small (2 files)

---

## Checkpoint: UI & Routing Integrated (After Tasks 4–6)
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass

---

## Task 7: Retire legacy workbook files, migrate `questionValidation.test.ts`, and verify zero-leak bundle

**Description:** Move the 5 unit tests from `grammarBank.test.ts` into `questionValidation.test.ts`, delete all retired workbook pages/components/stores/data (`Home`, `Practice`, `Review`, `Progress`, `Settings`, `LibraryCatalog`, `FileDropZone`, `useGrammarStore`, `grammarBank`, `progress`, `core-grammar.json`), update `questionBanks.test.ts`, and confirm the production JS bundle contains zero `exercise/*.json` data.

**Acceptance criteria:**
- [x] `workspace/src/utils/questionValidation.test.ts` runs all 5 pure parser/ID unit tests.
- [x] All retired legacy files and `workspace/src/data/core-grammar.json` are deleted cleanly with no dangling imports.
- [x] `workspace/src/utils/questionBanks.test.ts` validates `exercise/*.json`, `workspace/public/tests/*.json`, and pure-module isolation without relying on `workspace/src/data/`.
- [x] Production build (`workspace/dist/assets/*.js`) contains zero `exercise/*.json` question strings and no `import.meta.glob` exercise chunks.

**Verification:**
- [x] Tests pass: `npm run test` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)
- [x] Build succeeds & bundle-leak check passes: `npm run build` + string scan on `workspace/dist/assets/*.js`

**Dependencies:** Task 6

**Files likely touched:**
- `workspace/src/utils/questionValidation.test.ts` (added)
- `workspace/src/utils/questionBanks.test.ts` (updated)
- Retired legacy files (deleted)

**Estimated scope:** Medium (cleanup + 2 test files)

---

## Checkpoint: `exam-runner` Complete
- [x] All acceptance criteria in `spec/SPEC-exam-runner.md` satisfied
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`
- [x] Zero `exercise/*.json` data in `workspace/dist/assets/*.js`
- [x] Manual/browser verification of `#/`, `#/t/sample-past-simple`, reload resume, submit/scorecard, and `#/t/does-not-exist`
