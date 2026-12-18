# Task Checklist: `test-package` — V1

Source plan: `tasks/plan.md` | Source spec: `spec/SPEC-test-package.md`

---

## Task 1: Extract pure question validation utilities into `questionValidation.ts`

**Description:** Move pure question hashing, validation, parsing, and category grouping helpers out of `grammarBank.ts` into a standalone `questionValidation.ts` module with zero `import.meta.glob` or `exercise/` references, and re-export them from `grammarBank.ts` for backward compatibility.

**Acceptance criteria:**
- [x] `workspace/src/utils/questionValidation.ts` exports `buildQuestionId`, `validateQuestion`, `parseQuestionsText`, `parseQuestionsValue`, and `groupByCategory` with zero `import.meta.glob`, `window`, or `exercise/` references.
- [x] `workspace/src/utils/grammarBank.ts` delegates to and re-exports those functions so all existing callers and `grammarBank.test.ts` work without changes.

**Verification:**
- [x] Tests pass: `npm run test -- grammarBank` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)

**Dependencies:** None

**Files likely touched:**
- `workspace/src/utils/questionValidation.ts`
- `workspace/src/utils/grammarBank.ts`

**Estimated scope:** Small (2 files)

---

## Task 2: Add `TestDefinition` and loader contract types in `types/test.ts`

**Description:** Create `workspace/src/types/test.ts` defining the public TypeScript contract for test packages (`TestToken`, `TestSettings`, `TestDefinition`, `LoadedTest`, `TestLoadErrorCode`, `TestLoadResult`) referencing `Question`, `ParsedQuestion`, and `ParseIssue` from `@/types/grammar`.

**Acceptance criteria:**
- [x] `workspace/src/types/test.ts` exports all six types matching the exact shapes in `spec/SPEC-test-package.md`.
- [x] No existing types in `workspace/src/types/grammar.ts` are broken or removed.

**Verification:**
- [x] Type check passes: `npm run check` (from `workspace/`)

**Dependencies:** None

**Files likely touched:**
- `workspace/src/types/test.ts`

**Estimated scope:** XS (1 file)

---

## Task 3: Implement `testPackage.ts` with full Vitest coverage in `testPackage.test.ts`

**Description:** Following TDD (write failing tests first), implement token validation, flexible URL/code token extraction, hash/shareable URL builders, strict `TestDefinition` parsing with settings defaults and duplicate `QuestionId` rejection, and `loadTestByToken` with typed error handling.

**Acceptance criteria:**
- [x] `workspace/src/utils/testPackage.ts` exports `DEFAULT_TEST_SETTINGS`, `isValidTestToken`, `extractTokenFromInput`, `buildTestHashPath`, `buildShareableTestUrl`, `parseTestDefinition`, and `loadTestByToken`.
- [x] `workspace/src/utils/testPackage.test.ts` tests valid/invalid tokens (including traversal attempts), `extractTokenFromInput` across raw tokens/hash paths/full URLs, `parseTestDefinition` edge cases (defaults, bad settings, invalid questions, empty questions, duplicate `QuestionId`, token mismatch), and `loadTestByToken` across 200, 404, 500, network failure, malformed JSON, token mismatch, and invalid token (confirming `fetch` is not invoked).
- [x] `testPackage.ts` has zero `window`, `localStorage`, or `import.meta.glob` dependencies.

**Verification:**
- [x] Tests pass: `npm run test -- testPackage` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)

**Dependencies:** Task 1, Task 2

**Files likely touched:**
- `workspace/src/utils/testPackage.ts`
- `workspace/src/utils/testPackage.test.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: After Tasks 1–3
- [x] `npm run test` passes (`grammarBank.test.ts`, `testPackage.test.ts`, `questionBanks.test.ts`)
- [x] `npm run check` passes with zero errors

---

## Task 4: Add `sample-past-simple.json` and extend `questionBanks.test.ts`

**Description:** Create an initial published sample test package at `workspace/public/tests/sample-past-simple.json` (5 curated Past Simple questions from `exercise/pastSimple.json`) and extend `questionBanks.test.ts` to validate every `workspace/public/tests/*.json` file against `parseTestDefinition` (verifying filename stem === `token`) and assert that `questionValidation.ts` and `testPackage.ts` contain no `import.meta.glob` references.

**Acceptance criteria:**
- [x] `workspace/public/tests/sample-past-simple.json` is a valid `version: 1` `TestDefinition` with `token: "sample-past-simple"` and 5 unique Past Simple questions.
- [x] `workspace/src/utils/questionBanks.test.ts` validates all `exercise/*.json` files AND all `workspace/public/tests/*.json` files (including filename stem === `token`) AND checks pure-module bundle isolation.
- [x] `workspace/dist/tests/sample-past-simple.json` is emitted on `npm run build`.

**Verification:**
- [x] Tests pass: `npm run test` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)
- [x] Build succeeds: `npm run build` (from `workspace/`)

**Dependencies:** Task 3

**Files likely touched:**
- `workspace/public/tests/sample-past-simple.json`
- `workspace/src/utils/questionBanks.test.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: `test-package` Complete
- [x] All acceptance criteria in `spec/SPEC-test-package.md` satisfied
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`
- [x] Ready for human review before starting `exam-runner` spec
