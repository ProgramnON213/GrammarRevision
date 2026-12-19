# Task Checklist: `test-package-v2` (Multi-Type & Multi-Subject Question Contract)

Source plan: `tasks/plan.md` | Source spec: `spec/SPEC-test-package-v2.md`

---

## Task 1: Define multi-type types and implement validation/normalization (TDD)

**Description:** Update `workspace/src/types/grammar.ts` (discriminated union `McqQuestion | MultiSelectQuestion | TrueFalseQuestion`, `TrueFalseStatement`, `subject`, `points`) and `workspace/src/types/test.ts` (`TestVersion = 1 | 2`, `subject`). Using TDD, update `workspace/src/utils/questionValidation.ts` and `workspace/src/utils/questionValidation.test.ts` to validate and normalize all 3 question types, enforce unique `options` on both `mcq` and `multi_select`, auto-assign `a/b/c/d` statement IDs when omitted, preserve V1 MCQ `QuestionId`s, and add `getQuestionPoints()` and `inferSubjectFromPath()`.

**Acceptance criteria:**
- [x] `grammar.ts` exports `QuestionType`, `QuestionBase`, `McqQuestion`, `MultiSelectQuestion`, `TrueFalseStatement`, `TrueFalseQuestion`, and `Question`.
- [x] `test.ts` exports `TestVersion = 1 | 2` and adds optional `subject?: string` on `TestDefinition` and `subject: string` on `LoadedTest`.
- [x] `questionValidation.ts` exports `DEFAULT_QUESTION_POINTS`, `MAX_QUESTION_POINTS`, `getQuestionPoints`, `inferSubjectFromPath`, `normalizeQuestion`, `validateQuestion`, `buildQuestionId`, `parseQuestionsText`, and `parseQuestionsValue` matching `spec/SPEC-test-package-v2.md`.
- [x] Omitted `type` normalizes to `"mcq"` with exact V1 `QuestionId`; `multi_select` and `true_false` prefix `type|` in `buildQuestionId()`; duplicate `options` are rejected for both `mcq` and `multi_select`.
- [x] `questionValidation.test.ts` covers all valid and invalid cases for `mcq`, `multi_select`, `true_false`, `points`, `subject`, `inferSubjectFromPath`, and ID stability.

**Verification:**
- [x] Focused tests pass: `npm run test -- questionValidation` (from `workspace/`)

**Dependencies:** None

**Files likely touched:**
- `workspace/src/types/grammar.ts`
- `workspace/src/types/test.ts`
- `workspace/src/utils/questionValidation.ts`
- `workspace/src/utils/questionValidation.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 2: Update `testPackage.ts` for `version: 1 | 2` and `subject`, and expand tests

**Description:** Using TDD, update `parseTestDefinition()` in `workspace/src/utils/testPackage.ts` to accept `version: 1 | 2`, validate optional `subject` (`<= 80` chars, normalized to `""` on `LoadedTest`), and propagate `defaultSubject` into `parseQuestionsValue()`. Expand `workspace/src/utils/testPackage.test.ts` with V2 multi-type and `subject` test cases while preserving all V1 test coverage.

**Acceptance criteria:**
- [x] `parseTestDefinition()` accepts `version: 1` and `version: 2`, rejects any other version, validates optional `subject`, and parses mixed `mcq` + `multi_select` + `true_false` tests.
- [x] `testPackage.test.ts` verifies V1 compatibility, V2 multi-type parsing, `subject` validation/normalization, invalid `version: 3`, and duplicate question ID rejection across mixed types.

**Verification:**
- [x] Focused tests pass: `npm run test -- testPackage` (from `workspace/`)

**Dependencies:** Task 1

**Files likely touched:**
- `workspace/src/utils/testPackage.ts`
- `workspace/src/utils/testPackage.test.ts`

**Estimated scope:** Small (2 files)

---

## Task 3: Add minimal transitional `q.type === "mcq"` guards to V1 call sites & test fixtures

**Description:** Add minimal, non-breaking `q.type === "mcq"` type guards in the 5 existing V1 files that directly access `question.options` or `question.correctAnswer` (`examSession.ts`, `useExamStore.ts`, `TestRunner.tsx`, `ExamScorecard.tsx`, `QuestionPicker.tsx`) and add explicit `type: "mcq"` to typed `Question` literals in V1 unit test files so `tsc -b --noEmit`, `eslint .`, and all existing tests stay 100% green until `exam-runner-v2` and `teacher-builder-v2` land.

**Acceptance criteria:**
- [x] V1 source files compile cleanly under `"strict": true` with zero behavior change for existing MCQ tests.
- [x] All existing unit test suites (`examSession`, `examStorage`, `useExamStore`, `teacherBuilder`, `saveTestMiddleware`, `testPackage`, `questionValidation`, `richContent`, `MermaidDiagram`, `RichContent`) pass.

**Verification:**
- [x] Full test suite passes: `npm run test` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)

**Dependencies:** Task 1, Task 2

**Files likely touched:**
- `workspace/src/utils/examSession.ts`
- `workspace/src/stores/useExamStore.ts`
- `workspace/src/pages/TestRunner.tsx`
- `workspace/src/components/exam/ExamScorecard.tsx`
- `workspace/src/components/teacher/QuestionPicker.tsx`
- (and explicit `type: "mcq"` in V1 typed test fixtures: `examSession.test.ts`, `examStorage.test.ts`, `useExamStore.test.ts`, `teacherBuilder.test.ts`)

**Estimated scope:** Medium (5 source files + 4 test fixtures)

---

## Checkpoint: Schema, Loader & Compilation Green (After Tasks 1–3)
- [x] `npm run test` passes across all suites
- [x] `npm run check` and `npm run lint` pass with zero errors

---

## Task 4: Reorganize `exercise/english/`, add multi-subject banks & V2 sample test, and upgrade `questionBanks.test.ts`

**Description:** Move all 14 existing English grammar JSON files from `exercise/*.json` into `exercise/english/*.json` (without modifying their contents), create `exercise/math/ham-so-va-hinh-hoc.json` and `exercise/chemistry/hoa-hoc-co-ban.json` covering `mcq`, `multi_select`, `true_false` (4 statements), LaTeX, `mhchem`, GFM tables, inline SVG, and Mermaid, create `workspace/public/tests/sample-multi-subject.json` (`version: 2`), and update `workspace/src/utils/questionBanks.test.ts` to recursively discover `exercise/**/*.json` and check `richContent.ts` + `mermaidRenderer.ts` for bundle isolation.

**Acceptance criteria:**
- [x] All 14 existing English JSON files reside under `exercise/english/*.json` with unchanged contents and validate cleanly with zero issues (including unique `options`).
- [x] `exercise/math/ham-so-va-hinh-hoc.json`, `exercise/chemistry/hoa-hoc-co-ban.json`, and `workspace/public/tests/sample-multi-subject.json` exist and validate cleanly through `questionBanks.test.ts`.
- [x] `workspace/public/tests/sample-past-simple.json` remains untouched and passes validation.
- [x] `questionBanks.test.ts` validates recursive `exercise/**/*.json`, all `workspace/public/tests/*.json`, and confirms `richContent.ts` + `mermaidRenderer.ts` do not reference `import.meta.glob` or `exercise/`.

**Verification:**
- [x] Full test suite passes: `npm run test` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)
- [x] Build & zero-leak check passes: `npm run build` + `workspace/dist/assets/*.js` scan

**Dependencies:** Task 3

**Files likely touched:**
- `exercise/english/*.json` (moved from `exercise/*.json`)
- `exercise/math/ham-so-va-hinh-hoc.json`
- `exercise/chemistry/hoa-hoc-co-ban.json`
- `workspace/public/tests/sample-multi-subject.json`
- `workspace/src/utils/questionBanks.test.ts`

**Estimated scope:** Medium (5 logical file groups)

---

## Checkpoint: `test-package-v2` Complete
- [x] All acceptance criteria in `spec/SPEC-test-package-v2.md` satisfied
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`
- [x] Zero `exercise/` or `TeacherBuilder` leakage in `workspace/dist/assets/*.js`
