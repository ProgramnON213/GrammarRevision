# Spec: `teacher-builder` — V1

Status: approved
Module id: `teacher-builder` (see `spec/capability-map.md`)
Depends on: `test-package` (`spec/SPEC-test-package.md`)

## Objective

Give the teacher a fast, local dev-only (`localhost`) test composer at `#/teacher` to build valid Azota-style test packages directly from `exercise/*.json` without hand-editing JSON:

- Browse, filter (by category, subcategory, and keyword), and either hand-pick or randomly sample questions from `exercise/*.json`.
- Configure test metadata (`title`, `description`, unguessable `token`) and exam rules (`timeLimitMinutes`, `shuffleQuestions`, `shuffleOptions`, `showExplanations`, `allowRetake`, `requireStudentName`).
- Generate ready-to-share student links (`<baseUrl>#/t/<token>`) and export schema-verified `<token>.json` files for `workspace/public/tests/`.
- Guarantee **zero production leakage**: `#/teacher`, `teacherBank.ts`, and every `exercise/*.json` file must be completely excluded from `npm run build` (`workspace/dist/`).

## Tech Stack

- React 18, TypeScript 5.8, Vite 6.4 (`import.meta.env.DEV` dead-code elimination + `React.lazy`), native `hashchange` routing (`useHashRoute`)
- Tailwind CSS 3 (`--paper`, `--ink`, `--muted`, `--accent`, `--accent-2`, `--card`, `--border`), Lucide React
- Vitest 4 for pure builder and middleware unit tests
- Zero new npm dependencies

## Commands

Run all commands from `workspace/`:
- Dev server (enables `#/teacher`): `npm run dev`
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Lint: `npm run lint` (`eslint .`)
- Production build (strips `#/teacher` and `exercise/`): `npm run build` (`tsc -b && vite build`)

## Project Structure

Files added or modified by `teacher-builder`:

```text
workspace/
├── vite.config.ts                        → Registers devTeacherSavePlugin() strictly when command === "serve" and disables production sourcemaps
├── dev/
│   ├── saveTestMiddleware.ts             → Hardened dev-only POST /__dev/save-test middleware (localhost same-origin, JSON content-type, schema validation, symlink-safe path confinement)
│   └── saveTestMiddleware.test.ts        → Unit tests for middleware origin/host checks, content-type, size limit, schema validation, and symlink/traversal rejection
└── src/
    ├── App.tsx                           → Add DEV-only lazy route #/teacher inside import.meta.env.DEV guard
    ├── hooks/
    │   └── useCopyFeedback.ts            → Shared clipboard copy hook with fallback and transient confirmation
    ├── components/
    │   ├── AppShell.tsx                  → Show subtle "Teacher Builder" nav button ONLY when import.meta.env.DEV is true
    │   └── teacher/
    │       ├── TestMetadataForm.tsx      → Title, description, token generator/editor, shareable URL base, and TestSettings toggles
    │       └── QuestionPicker.tsx        → Category/subcategory/search filters, random sampling controls, and question selection list
    ├── pages/
    │   └── TeacherBuilder.tsx            → Dev-only #/teacher page combining form, picker, save + instant preview, download, and share link
    └── utils/
        ├── teacherBank.ts                → Dev-only loader using import.meta.glob("../../../exercise/**/*.json") + parseQuestionsValue
        ├── teacherBuilder.ts             → Pure token generator, random question sampler, TestDefinition assembler/validator, JSON serializer
        └── teacherBuilder.test.ts        → Unit tests for token generation, random sampling, schema validation, and serialization
```

## Functional Specification

### 1. Strict Production Bundle Isolation

- `App.tsx` declares the lazy import **only** behind `import.meta.env.DEV`:
  ```tsx
  const TeacherBuilder = import.meta.env.DEV
    ? lazy(() => import("@/pages/TeacherBuilder"))
    : null;
  ```
- In production (`import.meta.env.DEV === false`), `#/teacher` is not registered (falls through to `* -> #/`), `AppShell` renders no teacher link, and Vite tree-shakes `TeacherBuilder.tsx`, `teacherBank.ts`, and all `exercise/*.json` files completely out of `workspace/dist/`.

### 2. Local Question Bank Loading (`teacherBank.ts`)

- Eagerly loads `../../../exercise/**/*.json` (dev-only) and validates every file using `parseQuestionsValue` from `questionValidation.ts`.
- Deduplicates by deterministic `QuestionId` and surfaces any parse issues as a non-blocking warning banner in the builder UI.

### 3. Pure Builder Logic (`teacherBuilder.ts`)

- `generateTestToken(prefix?: string, randomBytes?: (length: number) => Uint8Array): TestToken`
  - Produces an unguessable URL-safe token that always passes `isValidTestToken()`:
    - Optional `prefix` is slugified to lowercase `[a-z0-9-]` (max 32 chars) and joined with an 8-character random alphanumeric suffix (e.g., `past-simple-k8m2x9q4`).
    - When `prefix` is empty/non-alphanumeric, generates a 12-character random alphanumeric token.
  - Uses `crypto.getRandomValues` by default (injectable byte generator for deterministic tests).
- `pickRandomQuestions(pool: readonly ParsedQuestion[], count: number, excludeIds?: ReadonlySet<QuestionId>, rng?: () => number): ParsedQuestion[]`
  - Filters out already-selected IDs (`excludeIds`), shuffles deterministically with `rng`, and returns up to `Math.max(0, Math.floor(count))` unique items.
- `buildValidatedTestDefinition(input: TeacherDraftInput)`
  - Constructs a `TestDefinition` (`version: 1`, trimmed `token`, `title`, optional `description`, `createdAt`, `settings`, `questions`) and validates it with `parseTestDefinition(`${token}.json`, definition, token)` so the builder and runtime loader share one exact schema truth.
- `serializeTestDefinition(definition: TestDefinition): string`
  - Returns 2-space pretty-printed JSON with a trailing newline.

### 4. Teacher Builder UI (`#/teacher`)

- **Metadata & Settings (`TestMetadataForm`):**
  - `Title` (required, 1–160 chars) and `Description` (optional).
  - `Test Token` (pre-generated on load, editable with live `isValidTestToken()` feedback, plus **Regenerate** button that optionally derives a slug prefix from the title).
  - `Student Base URL` (saved in `localStorage` under `azota-teacher-base-url-v1`, defaults to current `window.location.href` stripped of `#...`) so teachers can paste their GitHub Pages URL once and immediately copy production student links.
  - `TestSettings` controls:
    - Time limit toggle (`Untimed` vs. integer minutes `1..300`)
    - Checkboxes/switches for `shuffleQuestions`, `shuffleOptions`, `showExplanations`, `allowRetake`, `requireStudentName`.
- **Question Picker (`QuestionPicker`):**
  - Filter by `Category` (`All` or specific category), `Subcategory` (`All` or specific subcategory within category), and keyword search across question text.
  - Bulk actions: **Add N random** (numeric input defaulting to `10`), **Add all filtered**, and **Clear selected**.
  - Interactive question list showing category/subcategory pills, question text, correct answer preview (visible to teacher only), and toggleable selection state.
  - Selected questions summary list with remove (`×`) and move up/down controls (so ordered tests keep exact teacher order when `shuffleQuestions` is `false`).
- **Export, Direct Save & Instant Preview Panel:**
  - Displays live readiness checklist (valid title, valid token, >= 1 question, zero schema errors).
  - **Save & Preview**: `POST /__dev/save-test` (`workspace/dev/saveTestMiddleware.ts`, registered only when `command === "serve"`) writes the schema-validated `<token>.json` directly into `workspace/public/tests/<token>.json` — enforcing same-origin localhost checks, `application/json` content-type, 1 MB body cap, full `TestDefinition` + question schema validation, and symlink-safe path confinement inside `workspace/public/tests/` — and enables one-click **Open Preview (`#/t/<token>`)** immediately!
  - **Download `<token>.json`**: fallback browser download of the serialized, schema-verified JSON file.
  - **Copy student link**: copies `buildShareableTestUrl(token, shareBaseUrl)` with inline "Copied!" confirmation.

## Code Style

Pure utilities in `teacherBuilder.ts` with zero DOM/browser dependencies (except default `crypto.getRandomValues` fallback), matching `testPackage.ts` and `examSession.ts`. UI components use `Card`, `Button`, `Pill`, `cn()`, and existing CSS theme tokens.

```ts
export function serializeTestDefinition(definition: TestDefinition): string {
  return `${JSON.stringify(definition, null, 2)}\n`;
}
```

## Testing Strategy

- **Framework:** Vitest (`npm run test` from `workspace/`)
- **Unit tests (`workspace/src/utils/teacherBuilder.test.ts`):**
  - `generateTestToken`: valid token with/without prefix, strips diacritics/symbols safely, respects 64-char limit, always satisfies `isValidTestToken()`.
  - `pickRandomQuestions`: excludes already-selected IDs, caps at available pool size, handles `count <= 0`, deterministic with injected RNG.
  - `buildValidatedTestDefinition`: builds valid `TestDefinition`, rejects empty title/invalid token/empty questions via `parseTestDefinition`.
  - `serializeTestDefinition`: round-trips cleanly through `JSON.parse` + `parseTestDefinition`.
- **Production bundle isolation check:**
  - Verify `npm run build` emits **zero** `TeacherBuilder` chunk, **zero** `exercise/*.json` question strings, and **zero** references to `#/teacher` or `Teacher Builder` in `workspace/dist/assets/*.js`.
- **Live browser verification (dev mode `npm run dev`):**
  - Open `#/teacher`, filter `exercise/*.json`, pick questions (manual + random), adjust settings, verify validation + generated link + export flow, and verify zero console errors.

## Boundaries

- **Always:**
  - Gate every import of `TeacherBuilder` and `teacherBank.ts` strictly behind `import.meta.env.DEV`.
  - Validate every exported test via `parseTestDefinition()` from `testPackage.ts` (never duplicate schema rules).
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` + bundle-leak check from `workspace/`.
- **Ask first:**
  - Adding a dev-only Vite middleware endpoint in `workspace/vite.config.ts` to write files directly to `workspace/public/tests/` (see Open Question #1).
  - Adding any new npm dependencies.
- **Never:**
  - Expose `#/teacher` or bundle `exercise/*.json` into `workspace/dist/`.
  - Write files outside `workspace/public/tests/` or accept unvalidated filenames/tokens.

## Success Criteria

1. Running `npm run dev` exposes `#/teacher` (with a dev-only header shortcut in `AppShell`) loading all 14 `exercise/*.json` banks cleanly.
2. Teacher can filter by category/subcategory/search, select questions manually or via "Add N random", configure metadata/settings, generate an unguessable token, copy the shareable `#/t/<token>` link, and export a valid `<token>.json` file.
3. Every exported JSON file passes `parseTestDefinition(fileName, json, token)` and `questionBanks.test.ts` without manual edits.
4. `npm run build` strips `TeacherBuilder`, `teacherBank`, and all `exercise/*.json` content completely from `workspace/dist/assets/*.js`.
5. `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`.

## Out of Scope (Deferred)

- **Importing external/custom `.json` files via drag-and-drop in the builder:** Deferred to V2; V1 reads from `exercise/*.json`.
- **Editing existing `workspace/public/tests/*.json` files inside the UI:** Deferred to V2.
- **Inline question authoring / editing forms (creating brand-new questions in the UI):** Deferred to V2; teachers edit `exercise/*.json` directly.
- **Hosted/authenticated online teacher dashboard:** Out of scope for static GitHub Pages V1.

## Open Questions

None — resolved during review:
1. Include the small dev-only Vite middleware (`POST /__dev/save-test` in `workspace/vite.config.ts`) for one-click save to `workspace/public/tests/<token>.json` and instant preview at `#/t/<token>`.
2. Keep V1 simple: creating new tests from `exercise/*.json` only (editing existing published tests stays deferred to V2).
