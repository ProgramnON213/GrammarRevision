# Implementation Plan: `test-package-v2` (Multi-Type & Multi-Subject Question Contract)

Source spec: `spec/SPEC-test-package-v2.md` (delta on `spec/SPEC-test-package.md`)

## Overview

Evolve the `Question` and `TestDefinition` contracts, pure validation/normalization utilities, and Vitest bank/fixture tests to support `mcq`, `multi_select`, and Vietnamese `"Đúng Sai"` (`true_false`) questions, optional `subject` and `points` metadata, `version: 1 | 2` test packages, and nested `exercise/<subject>/*.json` banks — while keeping all 14 existing English banks and `sample-past-simple.json` 100% backward-compatible and keeping the workspace compilable and green before `exam-runner-v2` and `teacher-builder-v2` land.

## Architecture Decisions

- **Normalized discriminated union at runtime:** `parseQuestionsText()` / `parseQuestionsValue()` accept V1 raw JSON omitting `"type"` and normalize it to `type: "mcq"`, auto-assign missing `true_false` statement IDs (`"a"`, `"b"`, `"c"`, `"d"`...), and optionally inherit `defaultSubject` so downstream UI/grading code operates on a clean, strict `McqQuestion | MultiSelectQuestion | TrueFalseQuestion` union.
- **Zero-break V1 deterministic IDs:** `buildQuestionId()` preserves the exact V1 hash key (`category|subcategory|question`) for `type === "mcq"`, and prefixes `${q.type}|` for `multi_select` and `true_false` so different question types sharing the same stem never collide.
- **Unique options enforced on both `mcq` and `multi_select`:** Rejects duplicate entries in `options` (`new Set(options).size !== options.length`) to prevent ambiguous answer selection and catch copy-paste errors in banks.
- **Transitional type-guard bridge:** Add minimal `q.type === "mcq"` guards in existing V1 `exam-runner` and `teacher-builder` call sites so `tsc`, Vitest, ESLint, and Vite builds stay 100% green between `test-package-v2` and the V2 UI modules.
- **Single validation source of truth:** `workspace/dev/saveTestMiddleware.ts` already delegates directly to `parseTestDefinition()`, so V2 validation extends automatically to local dev saves without code duplication.

## Dependency Graph

```text
Task 1: types/grammar.ts + types/test.ts + utils/questionValidation.ts + questionValidation.test.ts
    │
    ├──► Task 2: utils/testPackage.ts + utils/testPackage.test.ts
    │
    └──► Task 3: Transitional q.type === "mcq" guards in V1 call sites & V1 test fixtures
              │
              ▼
         Task 4: Move exercise/*.json -> exercise/english/*.json
                 + add math/chemistry banks & sample-multi-subject.json
                 + recursive questionBanks.test.ts
```

## Task List

See `tasks/todo.md` for full acceptance criteria, verification commands, and file scopes.

### Phase 1: Core Schema, Normalization & Package Loader
- [x] Task 1: Define multi-type `Question` / `TestDefinition` types and implement TDD validation/normalization (`grammar.ts`, `test.ts`, `questionValidation.ts`, `questionValidation.test.ts`)
- [x] Task 2: Update `testPackage.ts` for `version: 1 | 2` and `subject`, and expand `testPackage.test.ts`
- [x] Task 3: Add minimal transitional `q.type === "mcq"` type guards in V1 call sites & typed test fixtures so compilation stays green

### Checkpoint: Schema, Loader & Compilation Green
- [x] `npm run test`, `npm run check`, and `npm run lint` pass with all V1 & V2 unit tests green

### Phase 2: Multi-Subject Question Banks & V2 Published Fixture
- [x] Task 4: Move existing English banks to `exercise/english/`, add Math & Chemistry sample banks + `sample-multi-subject.json`, and upgrade `questionBanks.test.ts`

### Checkpoint: `test-package-v2` Complete
- [x] All acceptance criteria in `spec/SPEC-test-package-v2.md` satisfied
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` pass from `workspace/`
- [x] Bundle isolation check confirms zero `exercise/` or `TeacherBuilder` leakage in `workspace/dist/assets/*.js`

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| One of the 14 existing English JSON banks contains duplicate `options` | Medium (blocks move/validation without review) | Run `questionBanks.test.ts` immediately after enabling unique-options check; if any legacy file has a duplicate option, pause and surface it to the user before editing legacy JSON |
| Moving `exercise/*.json` into `exercise/english/*.json` breaks `teacherBank.ts` or tests | Low | `teacherBank.ts` already uses `import.meta.glob("../../../exercise/**/*.json")`; update `questionBanks.test.ts` to walk `exercise/` recursively |
| Changing `Question` to a discriminated union breaks V1 `exam-runner` / `teacher-builder` TypeScript build | High (breaks intermediate build) | Dedicated Task 3 adds minimal `q.type === "mcq"` type guards in the 5 V1 source files and updates typed `Question` test fixtures |
| V1 MCQ `QuestionId` changes unexpectedly | High (breaks compatibility with existing tests/drafts) | Keep exact V1 hash formula for `type === "mcq"` and assert identical IDs in `questionValidation.test.ts` |

## Open Questions

None.
