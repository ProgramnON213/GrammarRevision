# ADR-006: Backward-Compatible Multi-Type Question Union and Nested Subject Banks

## Status
Accepted

## Date
2026-12-19

## Context
V1 of the platform modeled every question as a single flat English grammar MCQ object (`category`, `subcategory`, `question`, `options`, `correctAnswer`, `explanation`) and restricted `TestDefinition.version` strictly to `1`. To support multi-subject Vietnamese exams (specifically single-choice MCQ, multi-select MCQ, and Vietnamese 2025 THPT `"Đúng Sai"` grouped-statement questions with MOET progressive partial credit and per-question point weights), the data contract needed to evolve under three strict constraints:
- **Zero breaking edits to V1 banks and tests:** All 14 existing English grammar JSON banks and `workspace/public/tests/sample-past-simple.json` must continue validating without modifying their JSON schemas.
- **Stable deterministic IDs:** Existing V1 MCQ questions must keep their exact V1 `QuestionId` (`buildQuestionId`) so stored IDs and references do not drift, while questions of different types sharing the same stem must not collide.
- **Strict TypeScript safety (`"strict": true`):** Downstream exam UI (`exam-runner-v2`) and builder UI (`teacher-builder-v2`) need exhaustive narrowing on `question.type` without defensive `undefined` checks scattered everywhere.

## Decision
1. **Normalized discriminated union (`workspace/src/types/grammar.ts`):**
   - Model `Question` as `McqQuestion | MultiSelectQuestion | TrueFalseQuestion`, discriminated by `type: "mcq" | "multi_select" | "true_false"`, sharing `QuestionBase` (`type`, optional `subject`, `category`, `subcategory`, `question`, `explanation`, optional `points`).
   - Enforce unique `options` (`new Set(options).size === options.length`) on both `mcq` and `multi_select` to prevent ambiguous answer selection and catch copy-paste errors.
   - Model Vietnamese `"Đúng Sai"` (`true_false`) with `statements: TrueFalseStatement[]` (`1..26` items, typically 4: `a, b, c, d`), where omitted statement `id`s are auto-assigned `"a"`, `"b"`, `"c"`, `"d"`... by index during normalization, and each statement supports an optional per-statement `explanation`.
2. **Parser-boundary V1 normalization (`workspace/src/utils/questionValidation.ts`):**
   - `normalizeQuestion()` treats omitted `type` in raw JSON as `"mcq"`, validates optional `points` (`>= 0.0001` and `<= 100`, defaulting to `1` via `getQuestionPoints()`), and populates omitted `subject` from an optional `defaultSubject` argument.
   - `buildQuestionId(q)` keeps the exact V1 hash key (`normalize(category)|normalize(subcategory)|normalize(question)`) when `q.type === "mcq"`, and prefixes `${q.type}|` plus normalized options (`multi_select`) or statement texts (`true_false`) so shared prompt stems never collide.
3. **Dual-version `TestDefinition` (`workspace/src/types/test.ts`, `workspace/src/utils/testPackage.ts`):**
   - Expand `TestVersion` to `1 | 2` and add optional `subject` (`<= 80` chars, normalized to `""` on `LoadedTest` and propagated as `defaultSubject` to question parsing).
   - `workspace/dev/saveTestMiddleware.ts` delegates directly to `parseTestDefinition()`, so dev saves inherit V2 validation automatically.
4. **Nested `exercise/<subject>/*.json` banks (`workspace/src/utils/questionBanks.test.ts`):**
   - Move the 14 existing English banks untouched into `exercise/english/*.json` and add multi-subject sample banks (`exercise/math/ham-so-va-hinh-hoc.json`, `exercise/chemistry/hoa-hoc-co-ban.json`) plus `workspace/public/tests/sample-multi-subject.json`.
   - Recursively validate `exercise/**/*.json` in `questionBanks.test.ts` (keeping flat `exercise/*.json` supported) and infer Vietnamese subject display names via `inferSubjectFromPath()`.

## Alternatives Considered

### Breaking V2-only schema requiring `"type": "mcq"` on every file
- **Pros:** Raw JSON matches runtime types with no normalization step.
- **Cons:** Breaks all 14 existing English banks, `sample-past-simple.json`, and any teacher-authored V1 test JSONs.
- **Rejected:** Normalizing omitted `type` to `"mcq"` at the single `normalizeQuestion()` boundary costs ~5 lines of code and preserves 100% backward compatibility.

### Single flat `Question` type with optional fields (`options?`, `correctAnswer?`, `correctAnswers?`, `statements?`)
- **Pros:** Zero transitional type-guard updates needed in V1 files.
- **Cons:** Loses TypeScript exhaustiveness checking; easy for grading or UI code to access the wrong field on the wrong question type.
- **Rejected:** A discriminated union catches mismatches at compile time under `"strict": true`.

### Separate top-level arrays per question type in `TestDefinition` (`mcqQuestions`, `trueFalseQuestions`)
- **Pros:** Slightly simpler per-section typing.
- **Cons:** Breaks mixed question ordering, unified `QuestionPalette` indexing (`1..N`), and `shuffleQuestions` across an exam.
- **Rejected:** A single ordered `questions: Question[]` array supports both sectioned and mixed tests seamlessly.

## Consequences
- **Zero-edit V1 compatibility:** All 14 legacy English banks and `sample-past-simple.json` validate cleanly with their original `QuestionId`s intact.
- **Compilable incremental rollout:** Minimal transitional `q.type === "mcq"` guards in V1 `exam-runner` and `teacher-builder` keep `tsc`, ESLint, Vitest, and Vite production builds green while `exam-runner-v2` and `teacher-builder-v2` are developed sequentially.
- **Extensible for V3:** Adding future question types (e.g., `"short_answer"` / "Trả lời ngắn") requires adding one union member and validator branch without breaking existing V1 or V2 test files.
