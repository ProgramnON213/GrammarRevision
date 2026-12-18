# Implementation Plan: `test-package` — V1

Source spec: `spec/SPEC-test-package.md`

## Overview

Build the foundation `test-package` module that defines the `TestDefinition` / `LoadedTest` domain contracts, separates pure question validation from the legacy `import.meta.glob` question-bank loader, implements safe token/URL parsing and runtime fetching from `./tests/<token>.json`, and adds a sample test package validated by automated Vitest schema tests.

## Architecture Decisions

- **Pure validation extraction (`questionValidation.ts`):** Separate `buildQuestionId`, `validateQuestion`, `parseQuestionsText`, `parseQuestionsValue`, and `groupByCategory` from `grammarBank.ts` so `testPackage.ts` never transitively imports `import.meta.glob("../../../exercise/**/*.json")`. `grammarBank.ts` re-exports those helpers to keep the existing app compiling until `exam-runner` retires legacy routes.
- **Discriminated union error handling (`TestLoadResult`):** Return typed `{ ok: true, test } | { ok: false, code, message, issues? }` outcomes instead of throwing for expected failure modes (`INVALID_TOKEN`, `NOT_FOUND`, `NETWORK_ERROR`, `INVALID_SCHEMA`).
- **Strict token & filename parity:** Tokens match `/^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/`, blocking path traversal (`..`, `/`, `\`) before any `fetch` call. Both `loadTestByToken` and `questionBanks.test.ts` assert that `test.token` matches the requested token / filename stem.
- **No-cache test fetches:** `loadTestByToken` passes `{ cache: "no-cache" }` to `fetch("./tests/<token>.json")` so teacher edits deployed to GitHub Pages are picked up reliably without stale browser caches.

## Dependency Graph

```text
workspace/src/types/grammar.ts (existing)
  ├── Task 1: workspace/src/utils/questionValidation.ts (+ grammarBank.ts re-exports)
  └── Task 2: workspace/src/types/test.ts
                │
                ▼
      Task 3: workspace/src/utils/testPackage.ts + testPackage.test.ts
                │
                ▼
      Task 4: workspace/public/tests/sample-past-simple.json + questionBanks.test.ts
```

## Task List

See `tasks/todo.md` for detailed acceptance criteria, verification commands, and file scopes.

### Phase 1: Pure Foundation & Contracts
- [x] Task 1: Extract pure question validation utilities into `questionValidation.ts`
- [x] Task 2: Add `TestDefinition` and loader contract types in `types/test.ts`

### Phase 2: Runtime Test Loader & Unit Tests
- [x] Task 3: Implement `testPackage.ts` with full Vitest coverage in `testPackage.test.ts`

### Checkpoint: Core `test-package` Suite
- [x] Unit tests (`grammarBank.test.ts`, `testPackage.test.ts`) pass and `npm run check` succeeds

### Phase 3: Sample Test Fixture & Bank Validation
- [x] Task 4: Add `sample-past-simple.json` and extend `questionBanks.test.ts` to validate `public/tests/*.json`

### Checkpoint: Module Complete
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`
- [x] Ready for review and next module (`exam-runner`)

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Accidental transitive import of `import.meta.glob` into `testPackage.ts` | High (leaks `exercise/*.json` into production bundle) | Import only from `questionValidation.ts` (never `grammarBank.ts`); verify in `questionBanks.test.ts` that neither `questionValidation.ts` nor `testPackage.ts` references `import.meta.glob` or `exercise/` |
| Breaking legacy `useGrammarStore.ts` before `exam-runner` is built | Med (breaks `npm run build` / existing tests) | Re-export all moved functions from `grammarBank.ts` so existing imports keep working unchanged |
| Mismatched filename vs. internal `token` in `public/tests/*.json` | Med (student gets `INVALID_SCHEMA` at runtime) | Enforce filename stem === `token` in `questionBanks.test.ts` so CI/tests fail before deploy |

## Open Questions

None.
