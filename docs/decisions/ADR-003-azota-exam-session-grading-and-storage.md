# ADR-003: Client-Side Azota Exam Engine, Grading, and Persistence

## Status
Accepted

## Date
2026-12-18

## Context
Students taking an assigned grammar test need an Azota-like exam workflow that works reliably in a static browser app — surviving accidental refreshes, supporting optional countdown timers without clock drift, preventing accidental spoilers before submission, and reporting scores in the Vietnamese 10-point classroom format.

Key requirements:
- **Exam integrity UX:** One question at a time with a numbered navigator palette (`1..N`), flagging, keyboard navigation, and submit-all-at-once grading (no instant right/wrong feedback while taking the test).
- **Classroom scoring format:** Display the 10-point Azota score (e.g., `8.0 / 10`) alongside the raw correct count (e.g., `4 / 5`) rather than percentages.
- **Resilient browser persistence:** Draft answers, shuffled question/option orders, flags, and countdown deadlines must survive page refreshes per test token without crashing if `localStorage` is unavailable, disabled, or manually tampered with.
- **Stable question identity:** Answer maps and flags must reference deterministic IDs rather than array indices so question shuffling and validation stay consistent.

## Decision
1. **Deterministic FNV-1a `QuestionId`:** Compute IDs via `buildQuestionId(q)` (`q_fnv1aBase36(normalize(category)|normalize(subcategory)|normalize(question))`) in `workspace/src/utils/questionValidation.ts`. Reject duplicate IDs within a single test file in `parseTestDefinition()`.
2. **Pure grading & session helpers (`workspace/src/utils/examSession.ts`):**
   - Score on a 10-point scale rounded to 2 decimal places (`Math.round((correctCount / totalQuestions) * 1000) / 100`, formatted with `.toFixed(1)` when whole, e.g., `8.0 / 10` or `6.67 / 10`) plus raw `correctCount / totalQuestions`.
   - Grade all questions at once upon manual confirmation (`SubmitConfirmDialog`) or timer expiration (`timeout`).
   - Respect per-test flags: `showExplanations` gates answer/explanation review tabs; `allowRetake: false` disables retakes in both UI and store (`retakeExam()` is a no-op).
3. **Drift-free isolated countdown (`ExamTimer.tsx`):**
   - Store an absolute ISO deadline (`endsAt = startedAt + timeLimitMinutes * 60_000`) when starting a timed test.
   - Render the ticking countdown inside `workspace/src/components/exam/ExamTimer.tsx` using pure `startCountdown()` from `examSession.ts` (polling at 250ms, emitting only when whole seconds change, and firing `onExpire` once at `0`) so the rest of `TestRunner` does not re-render every second.
   - On reload of an expired `in_progress` draft (`Date.now() >= Date.parse(endsAt)`), auto-submit immediately with `submittedAt = endsAt` and `submitReason: "timeout"`.
4. **Defensive per-token `localStorage` (`workspace/src/utils/examStorage.ts`):**
   - Namespace records by token (`azota-exam-v1:<token>`, `version: 1`) so tests never collide.
   - Wrap every `localStorage` read/write/remove in `try/catch`.
   - Validate loaded drafts against the loaded test's exact question IDs and option sets (dropping any saved answer not present in `optionOrders`), and validate loaded submitted `ExamResult` items against `expectedQuestionIds`, `validateQuestion()`, and finite bounds before trusting them in `useExamStore`.
   - Surface a non-blocking `storageWarning` banner in `TestRunner.tsx` whenever `saveStoredExam()` returns `false`, so students know when browser storage is unavailable.
   - Guard `selectAnswer()` and `toggleFlag()` in `useExamStore` against unknown `questionId`s or invalid option values.

## Alternatives Considered

### Instant feedback per question (legacy workbook behavior)
- **Pros:** Helpful for casual self-study drills.
- **Cons:** Does not simulate real exam conditions and prevents accurate assessment of student mastery.
- **Rejected:** The revamp explicitly targets Azota-style submit-all-at-once assessments.

### Decrementing a `remainingSeconds` counter in React/Zustand state
- **Pros:** Simple interval logic.
- **Cons:** Drifts when browser tabs are throttled in the background, resets or loses accuracy on page reload, and triggers full-page re-renders if stored in the root store.
- **Rejected:** Persisting absolute `endsAt` + isolating display ticks in `ExamTimer.tsx` eliminates both drift and unnecessary re-renders.

### Storing untrusted `localStorage` JSON directly with `JSON.parse(...) as ExamRecord`
- **Pros:** Less parsing code.
- **Cons:** Corrupted, manually edited, or outdated `localStorage` entries can crash the exam UI or display bogus scores/options.
- **Rejected:** Explicit shape validation in `examStorage.ts` (covered by `examStorage.test.ts`) ensures malformed storage falls back cleanly to a fresh `intro` state.

## Consequences
- **Predictable state machine:** `useExamStore` cleanly models `loading | error | intro | taking | submitted`, verified by unit tests (`examSession.test.ts`, `examStorage.test.ts`, `useExamStore.test.ts`).
- **Offline/refresh resilience:** Students can reload mid-exam without losing answers, flags, shuffled order, or remaining time.
- **Client-side storage caveat:** Because attempt state lives in browser `localStorage`, clearing browser storage or switching browsers resets an attempt (including `allowRetake: false`). Strict single-attempt enforcement and teacher grade collection remain V2 backend features.
- **Clipboard & print ergonomics:** Scorecard sharing uses `useCopyFeedback` (with `navigator.clipboard` + legacy `execCommand("copy")` fallback) and `@media print` CSS rules (`no-print` class) for clean PDF saving with zero extra npm dependencies.
