# Task Checklist: `teacher-builder` — V1

Source plan: `tasks/plan.md` | Source spec: `spec/SPEC-teacher-builder.md`

---

## Task 1: Implement pure builder utilities (`teacherBuilder.ts` + `teacherBuilder.test.ts`)

**Description:** Using TDD, implement pure helpers to generate unguessable URL-safe tokens, randomly sample unique questions from a filtered pool, assemble & validate a `TestDefinition` through `parseTestDefinition`, and serialize pretty-printed JSON.

**Acceptance criteria:**
- [x] `workspace/src/utils/teacherBuilder.ts` exports `TeacherDraftInput`, `generateTestToken`, `pickRandomQuestions`, `buildValidatedTestDefinition`, and `serializeTestDefinition`.
- [x] `generateTestToken` always produces a token passing `isValidTestToken()` (with or without title/prefix, stripping diacritics/punctuation safely, capping length <= 64).
- [x] `pickRandomQuestions` excludes already-selected IDs, never duplicates items, handles `count <= 0` or `count > available`, and is deterministic with an injectable RNG.
- [x] `buildValidatedTestDefinition` delegates validation to `parseTestDefinition()` and `serializeTestDefinition` round-trips cleanly.
- [x] `workspace/src/utils/teacherBuilder.test.ts` covers all functions and edge cases.

**Verification:**
- [x] Tests pass: `npm run test -- teacherBuilder` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)

**Dependencies:** None

**Files likely touched:**
- `workspace/src/utils/teacherBuilder.ts`
- `workspace/src/utils/teacherBuilder.test.ts`

**Estimated scope:** Small (2 files)

---

## Task 2: Add dev-only bank loader (`teacherBank.ts`) and dev-only save middleware (`vite.config.ts`)

**Description:** Create `teacherBank.ts` to eagerly load `../../../exercise/**/*.json` in dev mode via `parseQuestionsValue`, and add a small `configureServer`-only Vite plugin in `workspace/vite.config.ts` exposing `POST /__dev/save-test` to safely write validated `<token>.json` files into `workspace/public/tests/`.

**Acceptance criteria:**
- [x] `workspace/src/utils/teacherBank.ts` loads `exercise/**/*.json`, deduplicates by `QuestionId`, and returns `{ questions, issues, sources }`.
- [x] `workspace/vite.config.ts` registers `POST /__dev/save-test` inside `configureServer` (dev-only), validating token regex, path confinement inside `workspace/public/tests/`, JSON syntax, token parity, and `1MB` max body size before writing `<token>.json`.
- [x] `workspace/src/utils/questionBanks.test.ts` stays green and `teacherBank.ts` is not imported by any production module.

**Verification:**
- [x] Tests pass: `npm run test` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)

**Dependencies:** Task 1

**Files likely touched:**
- `workspace/src/utils/teacherBank.ts`
- `workspace/vite.config.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Builder Core Ready (After Tasks 1–2)
- [x] `npm run test` passes (`teacherBuilder.test.ts` + all existing suites)
- [x] `npm run check` and `npm run lint` pass with zero errors

---

## Task 3: Build `TestMetadataForm` and `QuestionPicker` components

**Description:** Create the two focused teacher composer UI components: `TestMetadataForm` (title, description, token editor + regenerate button, persisted student base URL, and `TestSettings` controls) and `QuestionPicker` (category/subcategory/search filters, "Add N random" / "Add all filtered" / "Clear", individual toggle list with teacher answer preview, and selected-question reorder/remove panel).

**Acceptance criteria:**
- [x] `workspace/src/components/teacher/TestMetadataForm.tsx` renders accessible controls for all metadata and `TestSettings` fields with live token validation feedback.
- [x] `workspace/src/components/teacher/QuestionPicker.tsx` filters `exercise/` questions by category, subcategory, and search text, supports manual toggling + "Add N random" + "Add all filtered", and lets the teacher reorder or remove selected questions.

**Verification:**
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)

**Dependencies:** Task 1

**Files likely touched:**
- `workspace/src/components/teacher/TestMetadataForm.tsx`
- `workspace/src/components/teacher/QuestionPicker.tsx`

**Estimated scope:** Small (2 files)

---

## Task 4: Build `TeacherBuilder` page and wire DEV-only route & header shortcut

**Description:** Implement `TeacherBuilder.tsx` combining `TestMetadataForm`, `QuestionPicker`, live schema validation, one-click **Save to `public/tests/`** + **Instant Preview (`#/t/<token>`)**, **Download `<token>.json`**, and **Copy student link**; register `#/teacher` lazily behind `import.meta.env.DEV` in `App.tsx` and add a dev-only header link in `AppShell.tsx`.

**Acceptance criteria:**
- [x] `workspace/src/pages/TeacherBuilder.tsx` loads `exercise/*.json` via `teacherBank.ts`, validates drafts via `buildValidatedTestDefinition()`, supports `POST /__dev/save-test` with instant `#/t/<token>` preview link, fallback `<token>.json` download, and copyable share URL.
- [x] `workspace/src/App.tsx` registers `/teacher` strictly behind `import.meta.env.DEV` + `React.lazy`.
- [x] `workspace/src/components/AppShell.tsx` shows the `Teacher Builder` shortcut ONLY when `import.meta.env.DEV` is true.
- [x] `npm run build` emits **zero** `TeacherBuilder` chunk, **zero** `exercise/*.json` strings, and **zero** `"Teacher Builder"` text in `workspace/dist/assets/*.js`.

**Verification:**
- [x] Tests pass: `npm run test` (from `workspace/`)
- [x] Type check passes: `npm run check` (from `workspace/`)
- [x] Lint passes: `npm run lint` (from `workspace/`)
- [x] Build & zero-leak check pass: `npm run build` + string scan on `workspace/dist/assets/*.js`
- [x] Live dev browser check (`npm run dev`): `#/teacher` → pick questions → Save → click Instant Preview → `#/t/<token>` loads cleanly (and clean up temporary saved test file afterward)

**Dependencies:** Task 2, Task 3

**Files likely touched:**
- `workspace/src/pages/TeacherBuilder.tsx`
- `workspace/src/App.tsx`
- `workspace/src/components/AppShell.tsx`

**Estimated scope:** Small (3 files)

---

## Checkpoint: `teacher-builder` Complete
- [x] All acceptance criteria in `spec/SPEC-teacher-builder.md` satisfied
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`
- [x] Zero `TeacherBuilder` / `exercise/*.json` leakage in `workspace/dist/assets/*.js`
- [x] Live dev browser verification confirms `#/teacher` → Save → Instant Preview `#/t/<token>` works end-to-end
