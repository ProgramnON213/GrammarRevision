# Task Checklist: `teacher-builder-v2` (Multi-Subject Filtering, Rich Preview & Vietnamese Teacher Builder)

Source plan: `tasks/plan.md` | Source spec: `spec/SPEC-teacher-builder-v2.md`

---

## Task 1: Multi-subject bank loader & subject inference (TDD)

**Description:** Using TDD, extract `buildTeacherBankFromEntries()` in `workspace/src/utils/teacherBank.ts` and pass `{ defaultSubject: inferSubjectFromPath(label) }` into `parseQuestionsValue()` so nested banks under `exercise/<subject>/*.json` inherit Vietnamese subject names while respecting explicit per-question `subject` overrides. Add `workspace/src/utils/teacherBank.test.ts`.

**Acceptance criteria:**
- [x] `buildTeacherBankFromEntries()` infers `"Tiếng Anh"`, `"Toán"`, `"Hóa học"`, etc. from relative bank paths (`english/*.json`, `math/*.json`, `chemistry/*.json`), leaves root-level banks without a default subject, and preserves explicit per-question `subject` overrides.
- [x] Deduplicates questions by deterministic `QuestionId` and collects `ParseIssue`s without dropping valid questions.
- [x] `loadTeacherQuestionBank()` delegates to `buildTeacherBankFromEntries()`.
- [x] `teacherBank.test.ts` passes all unit tests.

**Verification:**
- [x] Focused tests pass: `npm run test -- teacherBank` (from `workspace/`)

**Dependencies:** None

**Files likely touched:**
- `workspace/src/utils/teacherBank.ts`
- `workspace/src/utils/teacherBank.test.ts`

**Estimated scope:** Small (2 files)

---

## Task 2: V2 test assembly (`version: 2`, `subject`), summary helper & middleware V2 test (TDD)

**Description:** Using TDD, update `workspace/src/utils/teacherBuilder.ts` to accept optional `subject?: string` on `TeacherDraftInput`, emit `version: 2` (omitting blank `subject`), and export `summarizeSelectedQuestions()` returning `{ totalQuestions, totalPoints, byType, subjects }`. Expand `workspace/src/utils/teacherBuilder.test.ts` and add a V2 multi-type save test case in `workspace/dev/saveTestMiddleware.test.ts`.

**Acceptance criteria:**
- [x] `buildValidatedTestDefinition()` emits `version: 2`, includes trimmed `subject` when non-empty (omits when blank), and validates mixed `mcq` + `multi_select` + `true_false` questions via `parseTestDefinition()`.
- [x] `summarizeSelectedQuestions()` computes exact `totalQuestions`, rounded `totalPoints`, `byType` counts (`mcq`, `multi_select`, `true_false`), and sorted unique `subjects`.
- [x] `teacherBuilder.test.ts` and `saveTestMiddleware.test.ts` cover V2 mixed tests and pass 100%.

**Verification:**
- [x] Focused tests pass: `npm run test -- teacherBank teacherBuilder saveTestMiddleware` (from `workspace/`)

**Dependencies:** Task 1

**Files likely touched:**
- `workspace/src/utils/teacherBuilder.ts`
- `workspace/src/utils/teacherBuilder.test.ts`
- `workspace/dev/saveTestMiddleware.test.ts`

**Estimated scope:** Small-Medium (3 files)

---

## Checkpoint: Pure Builder Engine Green (After Tasks 1–2)
- [x] `npm run test -- teacherBank teacherBuilder saveTestMiddleware` passes 100%

---

## Task 3: Vietnamese `TestMetadataForm` & live `<RichContent />` `BankQuestionCard`

**Description:** Update `workspace/src/components/teacher/TestMetadataForm.tsx` to full Vietnamese copy and add the optional `"Môn học (tùy chọn)"` input with `<datalist>` suggestions from discovered bank subjects + `"Tổng hợp"`. Create focused, WCAG-compliant `workspace/src/components/teacher/BankQuestionCard.tsx` rendering subject/type/category/points badges, live `<RichContent />` stem & compact answer preview, sibling `"Thêm"` / `"Đã thêm"` and `"Xem chi tiết"` / `"Thu gọn"` buttons, and expandable options/Đúng-Sai statements/explanation preview.

**Acceptance criteria:**
- [x] `TestMetadataForm` renders Vietnamese headings, inputs, validation feedback, optional `subject` input (`maxLength={80}`) with datalist suggestions, and Vietnamese `TestSettings` descriptions (including Đúng/Sai canonical-order note on `shuffleOptions`).
- [x] `BankQuestionCard` uses `<article>` with sibling interactive buttons (no nested `<button>` inside `<button>`), renders stems & answers via `<RichContent />`, and toggles full options/statements/explanation preview cleanly.

**Verification:**
- [x] Verified via `npm run check`, `npm run lint`, and live dev browser walkthrough after Task 4.

**Dependencies:** Task 2

**Files likely touched:**
- `workspace/src/components/teacher/TestMetadataForm.tsx`
- `workspace/src/components/teacher/BankQuestionCard.tsx`

**Estimated scope:** Medium (2 files)

---

## Task 4: Multi-subject/type `QuestionPicker` & Vietnamese `TeacherBuilder`

**Description:** Upgrade `workspace/src/components/teacher/QuestionPicker.tsx` with 5 cascading filters (`Môn học`, `Dạng câu hỏi`, `Chủ đề`, `Chủ đề con`, `Tìm kiếm`), `INITIAL_VISIBLE_COUNT = 30`, `BankQuestionCard` integration, live total-points & question-type breakdown pills, `<RichContent inline />` selected-list previews, and Vietnamese labels. Upgrade `workspace/src/pages/TeacherBuilder.tsx` with `subject` state, Vietnamese UI copy, total-points readiness checklist, and V2 save/download/preview flow.

**Acceptance criteria:**
- [x] `QuestionPicker` cascades `Môn học` -> `Chủ đề` -> `Chủ đề con`, filters by `Dạng câu hỏi` (`mcq`, `multi_select`, `true_false`), searches stems/options/statements/explanations, and displays live total points & per-type counts.
- [x] `TeacherBuilder` wires `subject` into `TestMetadataForm` and `buildValidatedTestDefinition()`, displays bank/subject counts and Vietnamese readiness/save/preview states, and keeps `POST /__dev/save-test` working seamlessly.

**Verification:**
- [x] `npm run test`, `npm run check`, and `npm run lint` all pass from `workspace/`.

**Dependencies:** Task 2, Task 3

**Files likely touched:**
- `workspace/src/components/teacher/QuestionPicker.tsx`
- `workspace/src/pages/TeacherBuilder.tsx`

**Estimated scope:** Medium (2 files)

---

## Task 5: Full Verification, Production Leak Audit & Dev Browser Walkthrough

**Description:** Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` from `workspace/`. Audit `workspace/dist/assets/*.js` for zero `TeacherBuilder`/`teacherBank`/`exercise/` leakage and lazy Mermaid chunking. Run live dev-mode (`npm run dev`) browser walkthrough on `#/teacher`: verify multi-subject/type filtering, `<RichContent />` rendering (KaTeX, `mhchem`, table, SVG, Mermaid), `"Xem chi tiết"` toggle, composing & saving a temporary V2 test, opening instant preview `#/t/<token>`, and deleting the temporary test file afterward.

**Acceptance criteria:**
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass with zero errors/warnings.
- [x] Production dist audit confirms `mermaidInEntry: false` and zero `TeacherBuilder` / `teacherBank` / `save-test` / `exercise/` leaks.
- [x] Dev browser walkthrough passes end-to-end with zero console/page errors; temporary saved test file removed after verification.
- [x] `spec/SPEC-teacher-builder-v2.md`, `spec/capability-map.md`, `tasks/plan.md`, and `tasks/todo.md` updated to `implemented` / checked off.

**Verification:**
- [x] `npm run test`, `npm run check`, `npm run lint`, `npm run build` (from `workspace/`)
- [x] Bundle isolation audit on `workspace/dist/assets/`
- [x] Live dev browser walkthrough via browser subagent

**Dependencies:** Task 4

**Files likely touched:**
- `spec/SPEC-teacher-builder-v2.md`
- `spec/capability-map.md`
- `tasks/plan.md` & `tasks/todo.md`

**Estimated scope:** Small (verification + status sync)

---

## Checkpoint: `teacher-builder-v2` Complete
- [x] All acceptance criteria in `spec/SPEC-teacher-builder-v2.md` satisfied
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`
- [x] Zero production bundle leakage verified in `workspace/dist/assets/`
- [x] Live dev browser walkthrough (`#/teacher` -> save -> `#/t/<token>` preview) passed
