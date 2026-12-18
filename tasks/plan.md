# Implementation Plan: `teacher-builder` — V1

Source spec: `spec/SPEC-teacher-builder.md`

## Overview

Build the dev-only (`import.meta.env.DEV`) Teacher Test Builder at `#/teacher` so teachers can filter/select/sample questions from `exercise/*.json`, configure test rules, generate unguessable tokens and shareable `#/t/<token>` links, save `<token>.json` directly into `workspace/public/tests/` via a tiny dev-only Vite middleware for instant preview, and guarantee zero leakage into production builds (`workspace/dist/`).

## Architecture Decisions

- **Strict production tree-shaking:** Gate the lazy `TeacherBuilder` import in `App.tsx` and the header shortcut in `AppShell.tsx` behind `import.meta.env.DEV`. Vite replaces `import.meta.env.DEV` with `false` during `npm run build`, eliminating `TeacherBuilder`, `teacherBank.ts`, and every `exercise/*.json` asset from `workspace/dist/`.
- **Single schema source of truth:** `teacherBuilder.ts` validates every assembled `TestDefinition` through `parseTestDefinition()` from `testPackage.ts` rather than duplicating validation rules.
- **Dev-only direct save (`POST /__dev/save-test`):** Implement a minimal `configureServer` Vite plugin in `workspace/vite.config.ts` (runs ONLY in `vite` dev server, never in production or preview). Validate token format (`/^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/`), verify resolved path stays strictly inside `workspace/public/tests/`, check payload JSON + token parity, and write `<token>.json` cleanly for instant `#/t/<token>` preview.
- **Keep V1 simple:** Create new tests from `exercise/*.json` only; no drag-and-drop imports, inline question editing, or loading existing published tests.

## Dependency Graph

```text
test-package (implemented)
  ├── Task 1: teacherBuilder.ts + teacherBuilder.test.ts (pure TDD utilities)
  └── Task 2: teacherBank.ts (dev-only glob) + vite.config.ts (dev-only POST /__dev/save-test)
                │
                ▼
      Task 3: components/teacher/TestMetadataForm.tsx + QuestionPicker.tsx
                │
                ▼
      Task 4: pages/TeacherBuilder.tsx + App.tsx (DEV-only route) + AppShell.tsx (DEV-only link)
```

## Task List

See `tasks/todo.md` for full acceptance criteria, verification commands, and file scopes.

### Phase 1: Pure Builder Utilities & Dev-Only Save Middleware
- [x] Task 1: Implement pure token generation, random sampling, validation, and serialization (`teacherBuilder.ts`)
- [x] Task 2: Add dev-only question bank loader (`teacherBank.ts`) and dev-only save endpoint (`vite.config.ts`)

### Checkpoint: Builder Core Ready
- [x] `npm run test` passes (including `teacherBuilder.test.ts`) and `npm run check` succeeds

### Phase 2: Teacher Builder UI & Dev-Only Wiring
- [x] Task 3: Build `TestMetadataForm` and `QuestionPicker` components
- [x] Task 4: Build `TeacherBuilder` page (Save + Instant Preview, Download, Copy Link) and wire DEV-only route/header link

### Checkpoint: Module Complete & Bundle Isolation Verified
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass
- [x] Production bundle check proves `workspace/dist/assets/*.js` has zero `TeacherBuilder`, `teacherBank`, or `exercise/*.json` strings
- [x] Live dev browser verification (`npm run dev`) confirms `#/teacher` compose → Save to `public/tests/` → instant Preview `#/t/<token>` works end-to-end (cleaning up temporary test file afterward)

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Production build accidentally bundles `TeacherBuilder` or `exercise/*.json` | High (violates core isolation invariant) | Keep `import.meta.glob` strictly inside `teacherBank.ts` (imported only by `TeacherBuilder.tsx`), guard `App.tsx` lazy import behind `import.meta.env.DEV`, and scan `workspace/dist/assets/*.js` after `npm run build` |
| Path traversal or arbitrary writes via `POST /__dev/save-test` | High (local filesystem safety) | Enforce strict token regex (`^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$`), `path.resolve` prefix check inside `workspace/public/tests`, `1MB` body limit, and `configureServer`-only registration |
| Vite dev server `fs.allow` or `public/tests/` reload race after saving | Low (preview 404 right after save) | Write file synchronously/awaited before returning `200 OK` from `/__dev/save-test`, and `loadTestByToken` already fetches with `{ cache: "no-cache" }` |

## Open Questions

None.
