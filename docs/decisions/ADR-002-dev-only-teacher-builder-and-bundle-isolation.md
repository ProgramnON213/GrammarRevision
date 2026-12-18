# ADR-002: Dev-Only Teacher Builder and Production Bundle Isolation

## Status
Accepted

## Date
2026-12-18

## Context
Teachers maintain 14+ raw grammar question banks under `exercise/*.json` (280+ questions) and need a fast UI to filter, randomly sample, reorder, and export validated `<token>.json` test packages with instant local preview — without hand-editing JSON or leaking any question bank or authoring UI into the student production bundle (`workspace/dist/`).

Key constraints:
- **Zero production leakage:** `TeacherBuilder`, `teacherBank.ts`, `exercise/**/*.json`, and dev save middleware must never appear in `workspace/dist/`.
- **Single schema source of truth:** Exported test files must satisfy the exact same `parseTestDefinition()` contract used by the student runtime loader.
- **Local filesystem safety:** Direct saving to `workspace/public/tests/<token>.json` from the browser during `npm run dev` runs an HTTP endpoint on localhost and must guard against cross-origin CSRF, arbitrary file writes, symlink escapes, oversized payloads, and malformed JSON.

## Decision
1. **Strict `import.meta.env.DEV` + `React.lazy` gating:**
   - `workspace/src/App.tsx` declares `const TeacherBuilder = import.meta.env.DEV ? lazy(() => import("@/pages/TeacherBuilder")) : null;`.
   - `workspace/src/components/AppShell.tsx` renders the `Teacher Builder` header link only when `import.meta.env.DEV` is true.
   - `import.meta.glob("../../../exercise/**/*.json")` lives exclusively in `workspace/src/utils/teacherBank.ts`, imported only by `TeacherBuilder.tsx`.
   - Pure question validation helpers (`questionValidation.ts`) stay completely free of `import.meta.glob`.
2. **Dev-only Vite config & no production sourcemaps:**
   - `workspace/vite.config.ts` registers `devTeacherSavePlugin()` and `react-dev-locator` only when `command === "serve"`, and sets `build.sourcemap: false` so production builds do not emit source maps alongside static assets.
3. **Hardened Node save middleware (`workspace/dev/saveTestMiddleware.ts`):**
   - Mounted only at `POST /__dev/save-test` during `vite` dev server.
   - Enforces: `POST`-only (`405`), loopback `Host` + matching `Origin` + `Sec-Fetch-Site` (`same-origin`/`none`) check (`403`), `application/json` `Content-Type` (`415`), `1 MB` max payload (`413`), full `TestDefinition` + question + duplicate-ID validation via `isValidTestToken()` and `parseTestDefinition()` imported from `../src/utils/testPackage` (`400`), and `fs.realpathSync` + `path.relative` + `fs.lstatSync` symlink rejection confined strictly to `workspace/public/tests/`.
   - Unit-tested in `workspace/dev/saveTestMiddleware.test.ts`.
4. **Browser download fallback:** `TeacherBuilder.tsx` also supports downloading `<token>.json` directly in case the teacher prefers manual placement.

## Alternatives Considered

### Standalone CLI script (e.g., `node scripts/create-test.mjs`)
- **Pros:** Zero HTTP surface area, zero risk of bundling into frontend.
- **Cons:** Slow for visually scanning, searching, filtering, hand-picking, and reordering grammar questions across 14 categories; no instant visual preview in the student UI.
- **Rejected:** A local web UI in Vite dev mode gives much faster authoring and one-click preview (`#/t/<token>`).

### Production password-protected `/teacher` route
- **Pros:** Teachers could author tests without running Node locally.
- **Cons:** In a static GitHub Pages app, a client-side password cannot protect bundled `exercise/*.json` banks or write files back to git without embedding GitHub credentials.
- **Rejected:** Compromises bundle isolation and introduces secret-management risk.

### Inline save handler inside `vite.config.ts` without origin/symlink checks
- **Pros:** Fewer files.
- **Cons:** Harder to unit-test in isolation and vulnerable to cross-origin `POST` requests from other tabs if a developer visits untrusted sites while `npm run dev` is running.
- **Rejected:** Extracting `workspace/dev/saveTestMiddleware.ts` makes security invariants testable (`saveTestMiddleware.test.ts`) and keeps `vite.config.ts` minimal.

## Consequences
- **Verified zero leakage:** `npm run build` tree-shakes `TeacherBuilder`, `teacherBank.ts`, and all `exercise/*.json` files completely out of `workspace/dist/assets/*.js`.
- **Fast local workflow:** Running `npm run dev` gives teachers `#/teacher` → one-click **Save to `public/tests/`** → one-click **Open Preview (`#/t/<token>`)**.
- **Single validation source of truth:** `workspace/src/utils/testPackage.ts` uses a relative import (`./questionValidation`) so `workspace/dev/saveTestMiddleware.ts` imports `isValidTestToken()` and `parseTestDefinition()` directly in Node without relying on frontend `@/` path aliases. Client and dev server validation rules cannot drift.
- **V1 scope limit:** `TeacherBuilder` creates new tests from `exercise/*.json`; loading/editing existing `workspace/public/tests/*.json` files and inline question authoring remain deferred to V2.
