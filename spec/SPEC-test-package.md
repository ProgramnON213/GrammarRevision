# Spec: `test-package` — V1

Status: approved
Module id: `test-package` (see `spec/capability-map.md`)

## Objective

Define the canonical data contract, validation rules, token handling, and runtime static loader for isolated grammar tests.

Both downstream modules (`exam-runner` and `teacher-builder`) depend on `test-package` as their single source of truth for:
- What a valid published test JSON file (`workspace/public/tests/<token>.json`) looks like, reusing the existing `Question` schema from `exercise/*.json`.
- How test tokens and pasted test URLs are validated and normalized safely (preventing path traversal and malformed fetches).
- How the student app fetches and validates a single test package at runtime without bundling `exercise/*.json` or any catalog index.
- Automated Vitest schema validation covering both `exercise/*.json` and `workspace/public/tests/*.json`.

## Tech Stack

- TypeScript 5.8 (`strict` via `workspace/tsconfig.json`)
- Vite 6.3 (`public/` static asset serving with `base: "./"`)
- Vitest 2.1 for unit and fixture schema tests
- Zero new npm dependencies

## Commands

Run all commands from `workspace/`:
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Lint: `npm run lint` (`eslint .`)
- Production build: `npm run build` (`tsc -b && vite build`)

## Project Structure

Files owned or modified by `test-package`:

```text
workspace/
├── public/
│   └── tests/
│       └── sample-past-simple.json  → Sample published test package (5 questions from exercise/pastSimple.json)
└── src/
    ├── types/
    │   ├── grammar.ts               → Existing Question, QuestionId, ParsedQuestion, ParseIssue (kept intact)
    │   └── test.ts                  → New: TestToken, TestSettings, TestDefinition, LoadedTest, TestLoadResult
    └── utils/
        ├── questionValidation.ts    → New pure module: buildQuestionId, validateQuestion, parseQuestionsText, parseQuestionsValue (NO import.meta.glob)
        ├── grammarBank.ts           → Re-exports pure helpers from questionValidation.ts (keeps legacy bundled glob isolated until exam-runner retires it)
        ├── testPackage.ts           → New: token validation, URL extraction/building, TestDefinition parser/validator, loadTestByToken()
        ├── testPackage.test.ts      → New: unit tests for token rules, URL extraction, schema validation, and fetch error states
        └── questionBanks.test.ts    → Extended to validate workspace/public/tests/*.json against TestDefinition schema (including filename === token)
```

## Public Interface Contract

This is the boundary contract consumed by `exam-runner` and `teacher-builder`.

### Types (`workspace/src/types/test.ts`)

```ts
import type { ParseIssue, ParsedQuestion, Question } from "@/types/grammar";

export type TestToken = string;

export type TestSettings = {
  timeLimitMinutes: number | null; // null = untimed; integer 1..300 = countdown in minutes
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showExplanations: boolean;
  allowRetake: boolean;
  requireStudentName: boolean;
};

export type TestDefinition = {
  version: 1;
  token: TestToken;
  title: string;
  description?: string;
  createdAt?: string;
  settings?: Partial<TestSettings>;
  questions: Question[];
};

export type LoadedTest = {
  version: 1;
  token: TestToken;
  title: string;
  description: string;
  createdAt: string | null;
  settings: TestSettings;
  questions: ParsedQuestion[];
};

export type TestLoadErrorCode =
  | "INVALID_TOKEN"
  | "NOT_FOUND"
  | "NETWORK_ERROR"
  | "INVALID_SCHEMA";

export type TestLoadResult =
  | { ok: true; test: LoadedTest }
  | { ok: false; code: TestLoadErrorCode; message: string; issues?: ParseIssue[] };
```

### Exported Constants & Functions (`workspace/src/utils/testPackage.ts`)

1. `DEFAULT_TEST_SETTINGS: TestSettings`
   ```ts
   export const DEFAULT_TEST_SETTINGS: TestSettings = {
     timeLimitMinutes: null,
     shuffleQuestions: false,
     shuffleOptions: false,
     showExplanations: true,
     allowRetake: true,
     requireStudentName: false,
   };
   ```

2. `isValidTestToken(raw: string): boolean`
   - Matches `/^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/` (4 to 64 URL-safe characters, starting with alphanumeric).
   - Rejects empty strings, whitespace, `/`, `\`, `..`, `?`, `#`, and non-ASCII characters.

3. `extractTokenFromInput(input: string): TestToken | null`
   - Trims whitespace and extracts a valid `TestToken` from any of:
     - Raw token: `"grade8-tenses-7f3a9c"`
     - Hash route: `"#/t/grade8-tenses-7f3a9c"` or `"/t/grade8-tenses-7f3a9c"`
     - Full URL: `"https://example.github.io/GrammarRevision/#/t/grade8-tenses-7f3a9c"` (with optional trailing slash or query string)
   - Returns `null` if no valid token can be extracted.

4. `buildTestHashPath(token: TestToken): string` and `buildShareableTestUrl(token: TestToken, baseHref?: string): string`
   - `buildTestHashPath("abc123")` -> `"/t/abc123"` (for React Router `navigate`)
   - `buildShareableTestUrl("abc123", "https://user.github.io/repo/")` -> `"https://user.github.io/repo/#/t/abc123"`

5. `parseTestDefinition(fileName: string, raw: unknown, expectedToken?: string): TestLoadResult`
   - Validates `raw` is a non-null plain object.
   - `version` must strictly equal `1`.
   - `token` must pass `isValidTestToken`. If `expectedToken` is provided, `token` must strictly equal `expectedToken`.
   - `title` must be a non-empty trimmed string (<= 160 chars).
   - `description` (optional): if present, must be a string (defaults to `""`).
   - `createdAt` (optional): if present, must be a valid ISO date string (`!Number.isNaN(Date.parse(createdAt))`; defaults to `null`).
   - `settings` (optional): if present, must be a plain object. Every provided key must have the right type (`timeLimitMinutes` is `null` or integer `1..300`; booleans for all flags). Omitted keys inherit `DEFAULT_TEST_SETTINGS`.
   - `questions`: must be a non-empty array. Every item must pass `validateQuestion` from `questionValidation.ts` with zero issues. Duplicate question IDs within the same test are rejected with a clear `ParseIssue` (prevents key collisions in exam answer maps).
   - Returns `{ ok: true, test: LoadedTest }` or `{ ok: false, code: "INVALID_SCHEMA", message, issues }`.

6. `loadTestByToken(token: string, fetchImpl?: typeof fetch): Promise<TestLoadResult>`
   - Validates `token` via `isValidTestToken`; on failure immediately returns `{ ok: false, code: "INVALID_TOKEN", ... }` without issuing a network request.
   - Fetches `./tests/${encodeURIComponent(token)}.json` with `{ cache: "no-cache" }`.
   - HTTP `404` (or an SPA static-host `200 text/html` fallback) -> `{ ok: false, code: "NOT_FOUND", ... }`.
   - Other non-OK HTTP status or rejected `fetch` -> `{ ok: false, code: "NETWORK_ERROR", ... }`.
   - Invalid JSON body -> `{ ok: false, code: "INVALID_SCHEMA", ... }`.
   - Validates parsed JSON with `parseTestDefinition(`${token}.json`, json, token)`.

## Code Style

Pure TypeScript modules with explicit return types on public exports, zero React/DOM dependencies inside `utils/testPackage.ts` and `utils/questionValidation.ts`, and discriminated union results instead of throwing for expected runtime failures:

```ts
export function extractTokenFromInput(input: string): TestToken | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (isValidTestToken(trimmed)) return trimmed;

  const match = trimmed.match(/(?:#\/|\/)t\/([a-zA-Z0-9][a-zA-Z0-9_-]{3,63})(?:[/?#].*)?$/);
  return match && isValidTestToken(match[1]) ? match[1] : null;
}
```

## Testing Strategy

- **Framework:** Vitest (`npm run test` in `workspace/`)
- **Unit tests (`workspace/src/utils/testPackage.test.ts`):**
  - Token validation: valid slugs/random tokens, too short (<4), too long (>64), leading hyphen/underscore, path traversal (`../secret`, `a/b`, `a\\b`), whitespace/special chars.
  - `extractTokenFromInput`: raw token, `#/t/<token>`, full GitHub Pages URL with base path, trailing slash, invalid URLs.
  - `parseTestDefinition`: valid minimal test (settings omitted -> defaults applied), valid full test, wrong version, missing/empty title, invalid `timeLimitMinutes` (0, -5, 1.5, 999), invalid question item, empty `questions`, duplicate question IDs, `expectedToken` mismatch.
  - `loadTestByToken`: mocked `fetch` covering 200 valid, 404 (`NOT_FOUND`), 500 (`NETWORK_ERROR`), network rejection (`NETWORK_ERROR`), malformed JSON (`INVALID_SCHEMA`), token mismatch (`INVALID_SCHEMA`), and invalid token (verifies `fetch` is NOT called).
- **Fixture validation (`workspace/src/utils/questionBanks.test.ts`):**
  - Continues validating every `exercise/*.json` file.
  - Validates every `*.json` file in `workspace/public/tests/` using `parseTestDefinition(fileName, parsedJson, baseNameWithoutExt)` so CI/tests catch broken published tests or filename/token mismatches before deploy.
- **Bundle isolation check:** Verify `questionValidation.ts` and `testPackage.ts` contain zero references to `import.meta.glob` or `exercise/`.

## Boundaries

- **Always:**
  - Keep `questionValidation.ts` and `testPackage.ts` 100% pure (no `window`, no `localStorage`, no `import.meta.glob`).
  - Keep existing `exercise/*.json` files and existing `grammarBank.test.ts` passing without breaking `useGrammarStore.ts` yet (legacy removal happens in `exam-runner`).
  - Run `npm run test`, `npm run check`, and `npm run lint` before completing any task.
- **Ask first:**
  - Adding any validation library (e.g., `zod`) — V1 uses lightweight zero-dependency TypeScript validators to match `grammarBank.ts`.
  - Adding new question types beyond the existing MCQ `Question` schema.
- **Never:**
  - Generate or ship a manifest/index listing all files in `workspace/public/tests/`.
  - Auto-bundle `exercise/*.json` into `testPackage.ts`.

## Success Criteria

1. `workspace/src/types/test.ts`, `workspace/src/utils/questionValidation.ts`, and `workspace/src/utils/testPackage.ts` exist and export the full Public Interface Contract above.
2. `testPackage.test.ts` covers all token, URL extraction, schema validation, duplicate question ID, and mocked fetch error paths and passes 100%.
3. `workspace/public/tests/sample-past-simple.json` exists as a valid published test fixture, and `questionBanks.test.ts` validates both `exercise/*.json` and every `*.json` in `workspace/public/tests/` (including filename === `token`).
4. Existing `grammarBank.test.ts` continues to pass unchanged.
5. `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all succeed from `workspace/`.

## Out of Scope (Deferred)

- **Multi-type questions (fill-in-the-blank, passage groups, essay):** Deferred to V2; V1 wraps the existing MCQ `Question` schema.
- **Answer-key encryption / server-side grading:** Deferred to V2 (requires a backend); V1 is static-only on GitHub Pages.
- **Test expiration windows (`opensAt` / `closesAt`):** Deferred to V2; easily added as optional `TestSettings` fields later without breaking `version: 1`.
- **Exam UI, routing, and Teacher Builder UI:** Covered by `spec/SPEC-exam-runner.md` and `spec/SPEC-teacher-builder.md`.

## Open Questions

None — resolved during review:
1. Include `workspace/public/tests/sample-past-simple.json` as an initial verified sample test package.
2. Reject duplicate `QuestionId`s within a single test file so exam answer maps never collide.
