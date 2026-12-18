# ADR-001: Static Link-Isolated Test Delivery on GitHub Pages

## Status
Accepted (routing implementation amended by [ADR-004](ADR-004-native-hashchange-router.md))

## Date
2026-12-18

## Context
The application evolved from an open Grammar Revision Workbook (where every question bank in `exercise/*.json` was eagerly bundled into the client and browsable by anyone) into an Azota-style testing platform where a student should only access the specific test whose link the teacher shared.

Key constraints:
- **Zero-cost static hosting:** Must deploy cleanly to GitHub Pages (`.github/workflows/deploy.yml`) under a sub-path (e.g., `https://<user>.github.io/GrammarRevision/`) with no backend server or database to operate.
- **No public test catalog:** Visiting the site root (`#/`) must not reveal other tests, available tokens, or the full `exercise/` bank.
- **Safe runtime loading:** URL tokens come from untrusted user input and must never enable path traversal or malformed fetches.
- **Static SPA fallback behavior:** Static servers (such as `vite preview` or SPA fallbacks) often respond `200 OK` with `text/html` (`index.html`) for missing JSON files instead of `404`.

## Decision
1. **Hash routing + relative static fetches:** Use hash-based routing (`#/` and `#/t/:token`; originally `HashRouter` from `react-router-dom`, replaced by the native `useHashRoute` hook in [ADR-004](ADR-004-native-hashchange-router.md)) with Vite `base: "./"`. The root route `#/` renders an `AccessGate` accepting a raw token, `#/t/<token>`, or full URL; `#/t/:token` fetches only `./tests/<token>.json` (`cache: "no-cache"`) from `workspace/public/tests/`.
2. **Strict token validation:** Enforce `/^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/` via `isValidTestToken()` before issuing any `fetch`.
3. **No manifest or directory index:** Never generate or publish an index listing files in `workspace/public/tests/`.
4. **SPA fallback detection & referrer hygiene:** Map both HTTP `404` and `200 text/html` responses to `NOT_FOUND` in `loadTestByToken()`, and set `<meta name="referrer" content="no-referrer" />` in `workspace/index.html` to reduce accidental leakage of token URLs in outgoing referrers.

## Alternatives Considered

### Hosted backend + database (e.g., Supabase, Firebase, Express)
- **Pros:** True server-side access control, hidden answer keys until submission, centralized teacher gradebook.
- **Cons:** Adds hosting/auth/database maintenance, credentials management, and operational cost outside the static GitHub Pages requirement.
- **Rejected (for V1):** Out of scope for a zero-ops static teacher tool; can be layered on in V2 without changing the `TestDefinition` schema.

### Bundling all tests into the JS app with client-side route hiding
- **Pros:** Zero runtime `fetch` calls.
- **Cons:** Every test and answer key downloads to every student on initial load and is trivially discoverable in the JS bundle.
- **Rejected:** Violates the core link-isolation requirement and bloats production bundle size.

### `BrowserRouter` with clean `/t/:token` URLs
- **Pros:** Cleaner URLs without `#`.
- **Cons:** GitHub Pages returns `404` on direct loads/reloads of nested paths unless a custom `404.html` redirect hack is maintained, and sub-path deployments complicate relative `./tests/<token>.json` resolution.
- **Rejected:** `HashRouter` works reliably on GitHub Pages sub-paths and local `vite preview` with zero server rewrite rules.

## Consequences
- **Zero hosting ops:** Publishing a new test requires only committing `workspace/public/tests/<token>.json` and pushing to `main`.
- **Small, isolated production bundle:** Students download only the app shell and the single `<token>.json` file they have a link for.
- **Honest security boundary (capability URLs, not auth):** Because test files are static public assets on GitHub Pages, isolation relies on unguessable tokens (and repository visibility if public). A student with the link can still inspect the fetched JSON in browser DevTools, and if the GitHub repository itself is public, files under `workspace/public/tests/` are visible in git history. Answer-key secrecy requires a future backend (V2).
- **Schema gate in tests:** `workspace/src/utils/questionBanks.test.ts` validates every `workspace/public/tests/*.json` file (including `filename === token`) so malformed tests fail CI/local tests before deploy.
