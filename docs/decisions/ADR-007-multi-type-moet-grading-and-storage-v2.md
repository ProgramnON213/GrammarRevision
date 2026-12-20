# ADR-007: Multi-Type MOET 2025 Weighted Grading and `azota-exam-v2` Storage

## Status
Accepted *(extends ADR-003)*

## Date
2026-12-20

## Context
[ADR-003](ADR-003-azota-exam-session-grading-and-storage.md) established the V1 exam engine for unweighted single-choice MCQs (`answers: Record<QuestionId, string>`, `correctCount / totalQuestions * 10`, and `azota-exam-v1:<token>` storage). With [ADR-006](ADR-006-backward-compatible-multi-type-question-schema.md) introducing three auto-graded question types (`mcq`, `multi_select`, and Vietnamese `"Đúng / Sai"` `true_false`) plus optional per-question `points` weights, the student exam engine needed to handle:
- **Vietnamese MOET 2025 THPT Đúng/Sai scoring:** A 4-statement `true_false` question awards progressive partial credit (`10%`, `25%`, `50%`, `100%` of its `points` for 1, 2, 3, or 4 correct statements), rather than all-or-nothing or linear `25%`-per-statement scoring.
- **Mixed-weight tests:** Real multi-part Vietnamese exams assign different weights per part (e.g., `0.25` pts for MCQ, `0.5` pts for Multi-select, `1.0` pt for Đúng/Sai), while still reporting an Azota 10-point score alongside raw points — and preserving exact V1 scores for unweighted V1 tests.
- **Partial progress visibility:** Students answering only 2 of 4 statements on a `true_false` question should see it distinguished from fully answered and completely blank questions before submitting.
- **Safe client-side storage evolution:** V1 `localStorage` records (`azota-exam-v1:<token>`) assume string answers and `optionOrders.length >= 2` for every question, which is incompatible with `multi_select` arrays, `true_false` statement maps, and `statementResults` on submitted scorecards.

## Decision
1. **Discriminated `StudentAnswer` union (`workspace/src/utils/examSession.ts`, `workspace/src/stores/useExamStore.ts`):**
   - Model active answers as `{ type: "mcq"; selected: string } | { type: "multi_select"; selected: string[] } | { type: "true_false"; responses: Record<string, boolean> }`.
   - Expose dedicated, type-guarded store actions (`selectMcqAnswer`, `toggleMultiSelectAnswer`, `setTrueFalseAnswer`) that validate `phase === "taking"`, matching `question.type`, and allowed option or statement IDs. Toggling off the last `multi_select` choice removes the key from `answers`.
   - Classify progress via `getAnswerProgressStatus()` into `"unanswered" | "partial" | "complete"`, surfacing `"Làm dở"` indicators in `QuestionPalette` and explicit warnings in `SubmitConfirmDialog` when any `true_false` question has unanswered statements.
2. **Weighted MOET 2025 grading with V1 parity (`workspace/src/utils/examSession.ts`):**
   - Compute per-question `maxPoints = roundPoints(getQuestionPoints(q))` (default `1`, rounded to 4 decimal places via `roundPoints()` to prevent IEEE-754 summation drift).
   - `mcq` and `multi_select`: exact-match all-or-nothing (`maxPoints` or `0`; order-independent set equality for `multi_select`).
   - `true_false`: apply `MOET_4_STATEMENT_RATIOS = [0, 0.1, 0.25, 0.5, 1.0]` when `statements.length === 4`, and fall back to proportional `correctStatements / N` when `N ≠ 4`.
   - Compute `scoreOutOf10 = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 1000) / 100 : 0`. For V1 tests (all `mcq`, `points = 1`), `earnedPoints === correctCount` and `totalPoints === totalQuestions`, preserving exact V1 scores.
3. **Canonical `true_false` statement ordering (`prepareExamOrder`):**
   - When `settings.shuffleOptions === true`, shuffle `options` for `mcq` and `multi_select` only; preserve canonical `a, b, c, d` statement order for `true_false` (`optionOrders[id]` omitted) because statements in Vietnamese Đúng/Sai items progress in cognitive difficulty and may reference earlier statements.
4. **Clean `azota-exam-v2:<token>` storage namespace (`workspace/src/utils/examStorage.ts`):**
   - Persist V2 drafts and submitted results under `azota-exam-v2:<token>` with `version: 2`, strictly validating every record against the loaded `ParsedQuestion[]` (dropping malformed or type-mismatched answer entries safely on resume, and validating `statementResults` and numeric bounds on submitted records).
   - Ignore legacy `azota-exam-v1:<token>` records rather than migrating them in place.

## Alternatives Considered

### In-place migration of `azota-exam-v1:<token>` records into V2
- **Pros:** Preserves an already-submitted V1 scorecard on the exact same browser across the V1 → V2 upgrade.
- **Cons:** Requires maintaining V1 deserialization and synthetic score-backfill code forever, increases surface area for malformed storage bugs, and only matters for transient browser-local drafts.
- **Rejected:** A clean `azota-exam-v2:<token>` namespace guarantees zero cross-version corruption with minimal validation code.

### Linear partial credit (`correct / 4`) for 4-statement `true_false`
- **Pros:** Simpler single formula for all statement counts.
- **Cons:** Does not match Vietnam's MOET 2025 THPT national exam rubric (`0.1 / 0.25 / 0.5 / 1.0`), which teachers and students expect for 4-statement Đúng/Sai items.
- **Rejected:** Use MOET 2025 progressive ratios for `N === 4` and reserve proportional `k / N` as the fallback when `N ≠ 4`.

### Shuffling `true_false` statements when `shuffleOptions: true`
- **Pros:** Uniform behavior across all question types.
- **Cons:** Breaks pedagogical progression (`Nhận biết → Thông hiểu → Vận dụng`) and invalidates cross-statement references (e.g., "Từ kết quả ý a)...").
- **Rejected:** Keep `true_false` statements in canonical order and note this explicitly in `TestMetadataForm`.

## Consequences
- **Exact V1 & V2 accuracy:** V1 tests (`sample-past-simple.json`) grade identically to V1 while V2 mixed tests (`sample-multi-subject.json`) grade with exact MOET 2025 partial credit and weighted 10-point normalization (verified by 32 unit tests across `examSession`, `examStorage`, and `useExamStore`).
- **Clear student feedback:** Partially answered `true_false` items are visually distinct (`Làm dở`) in the navigator and flagged in the submission dialog before accidental submission.
- **One-time reset of browser-local V1 drafts:** Existing `azota-exam-v1:<token>` entries in a student's browser are ignored after deploying V2 (accepted trade-off for clean schema boundaries).
