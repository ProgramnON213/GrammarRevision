# ADR-004: Native `hashchange` Router (Replacing `react-router-dom`)

## Status
Accepted (amends routing implementation in ADR-001)

## Date
2026-12-18

## Context
[ADR-001](ADR-001-static-link-isolated-test-delivery.md) chose hash-based URLs (`#/`, `#/t/:token`, and dev-only `#/teacher`) so the static app deploys cleanly on GitHub Pages sub-paths with zero server rewrite rules. Initially this was implemented with `react-router-dom` v7 (`HashRouter`).

Bundle analysis after V1 completion showed `react-router` contributed ~363 KB of source (~39 KB minified / ~13.7 KB gzipped) — roughly half of the non-React application bundle — solely to match three static hash routes. It also introduced client-reachable dependency maintenance churn (`react-router` security advisories) for routing primitives the browser already provides natively (`window.location.hash`, `hashchange`, and `<a href="#...">`).

## Decision
1. **Replace `react-router-dom` with a native hash router (`workspace/src/hooks/useHashRoute.ts`):**
   - `parseHashRoute(rawHash, allowTeacher)` parses `#/` (Access Gate), `#/t/:token` (single segment, safely `decodeURIComponent`-decoded, ignoring optional trailing slashes and query strings), and dev-only `#/teacher` (strictly gated on `import.meta.env.DEV`).
   - Unknown hashes fall back to `{ page: "gate" }` and normalize via `window.history.replaceState(null, "", "#/")` without polluting browser history.
   - `navigateHash(path)` updates `window.location.hash` for programmatic navigation (e.g., `AccessGate` form submission).
   - Standard `<a href="#/...">` elements replace React Router `<Link>` components across `AppShell`, `ExamIntro`, `ExamScorecard`, `TestRunner`, and `TeacherBuilder`.
2. **Unit-test route parsing directly:** Cover root, unknown/nested paths, trailing slashes, query parameters, malformed percent-encoding, and `allowTeacher` gating in `workspace/src/hooks/useHashRoute.test.ts`.
3. **Uninstall `react-router-dom`:** Remove `react-router-dom` (and its 3 transitive packages) from `workspace/package.json` and `workspace/package-lock.json`.

## Alternatives Considered

### Keep `react-router-dom` v7 (`HashRouter`)
- **Pros:** Standard ecosystem API if the app later grows nested layouts, loaders, or dozens of routes.
- **Cons:** Ships ~39 KB minified (~13.7 KB gzipped) of unused Data Router / SSR / framework code for 3 hash routes and adds ongoing runtime security advisory exposure.
- **Rejected:** Overkill for a 3-route static exam platform; the hash URL contract (`#/`, `#/t/:token`, `#/teacher`) is unchanged, so a full router can be reintroduced later with zero URL breakage if V2 ever needs nested routing.

### Lightweight third-party router (e.g., `wouter`)
- **Pros:** Small bundle (~2 KB).
- **Cons:** Still adds a third-party runtime dependency for logic that takes ~60 lines of typed, unit-tested TypeScript using browser-native `hashchange` and `<a href="#...">`.
- **Rejected:** Platform APIs cover the entire requirement with zero dependencies.

## Consequences
- **Smaller production bundle:** Production JS dropped from `268.69 kB` (`84.07 kB` gzip) to `229.65 kB` (`70.37 kB` gzip) — a `-39.04 kB` raw / `-13.70 kB` gzip reduction — and 4 packages were removed from `node_modules`.
- **Identical public URL contract:** All existing student links (`#/`, `#/t/<token>`) and dev links (`#/teacher`) continue to work unchanged on GitHub Pages sub-paths and `localhost`.
- **Native browser link behavior:** Plain `<a href="#/...">` links support middle-click, open-in-new-tab, and copy-link-address natively with no wrapper component.
- **Scope trade-off:** Any future route addition requires updating `AppRoute` and `parseHashRoute()` in `workspace/src/hooks/useHashRoute.ts` plus its unit tests.
