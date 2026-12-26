# ADR-008: Route-Level Code Splitting and Vendor Chunking

## Status
Accepted

## Date
2026-12-20

## Context
After implementing the V2 rich-content pipeline (`katex`, `katex/contrib/mhchem`, `marked`, `dompurify`) and multi-type exam runner, production builds (`npm run build`) emitted a single monolithic entry chunk (`dist/assets/index-*.js` at `657.28 kB` raw / `199.47 kB` gzipped), triggering Vite's `> 500 kB` chunk-size warning and sitting directly on the `200 kB` gzipped initial-load budget.

Even students landing on `#/` (`AccessGate`) paid the full parse and download cost of `TestRunner`, KaTeX, `mhchem`, `marked`, and `DOMPurify` before entering a test code. Additionally, every app code edit invalidated the browser cache for stable third-party libraries (`react`, `react-dom`, `katex`).

## Decision
1. **Lazy-load `TestRunner` at the route boundary (`workspace/src/App.tsx`):**
   - Replace the eager static `import TestRunner from "@/pages/TestRunner"` with `const TestRunner = lazy(() => import("@/pages/TestRunner"))` wrapped in `<Suspense>` with a Vietnamese loading fallback (`"Đang tải bài thi..."`).
   - Keep `AccessGate` (`#/`) eager so the initial landing page renders immediately with minimal JS, and keep `TeacherBuilder` (`#/teacher`) strictly gated behind `import.meta.env.DEV` + `lazy()`.
2. **Split stable vendor chunks via `manualChunks` (`workspace/vite.config.ts`):**
   - `react-vendor`: `react`, `react-dom`, `scheduler` (~`142.9 kB` raw / `45.8 kB` gzip).
   - `katex-vendor`: `katex` + `katex/contrib/mhchem` (~`295.1 kB` raw / `86.0 kB` gzip) plus `katex/dist/katex.min.css` (imported in `RichContent.tsx`, ~`29.9 kB` raw / `8.1 kB` gzip), fetched only when `#/t/:token` (or dev `#/teacher`) mounts.
   - `rich-markdown`: `marked` + `dompurify` (~`96.0 kB` raw / `31.9 kB` gzip), shared cleanly across exam and diagram paths.
   - Leave `mermaid` untouched by `manualChunks` so Rollup preserves its completely isolated dynamic `import("mermaid")` chunk graph.
3. **Remove unused dev Babel plugin (`workspace/package.json`, `workspace/vite.config.ts`):**
   - Remove `babel-plugin-react-dev-locator` so dev mode no longer runs unnecessary Babel AST transforms on every JSX file.

## Alternatives Considered

### Keep a single entry bundle and raise `chunkSizeWarningLimit`
- **Pros:** Zero configuration.
- **Cons:** Hides a real `657 kB` initial download on `#/` and forces clients to re-download React and KaTeX whenever exam UI copy changes.
- **Rejected:** Violates the `< 200 kB` gzipped initial-load budget and hurts cold-load performance on mobile connections.

### Dynamically `import("katex")` inside `parseRichContent()`
- **Pros:** English-only `#/t/:token` tests would skip downloading KaTeX entirely.
- **Cons:** Turns `parseRichContent()` from a pure synchronous function into an async pipeline requiring loading/flicker states on every question stem, option, and scorecard row, and breaks existing synchronous rendering contracts and unit tests.
- **Rejected:** Route-level splitting plus independent `katex-vendor` caching captures the largest load win with zero rendering flicker or API churn; async KaTeX remains an option if non-STEM traffic later justifies it.

## Consequences
- **Measured `#/` initial JS & CSS reduction:** Initial JS dropped from `657.28 kB` raw (`199.47 kB` gzip) to `191.96 kB` raw (`62.02 kB` gzip: `49.04 kB` app entry + `142.92 kB` `react-vendor`) — **-70.8% raw / -68.9% gzip**. Moving `katex/dist/katex.min.css` out of global `index.css` into `RichContent.tsx` further cut initial `#/` render-blocking CSS from `58.64 kB` (`14.53 kB` gzip) to `29.22 kB` (`6.38 kB` gzip) — **-50.2% raw / -56.1% gzip**.
- **Zero chunk-size warnings:** Production builds complete cleanly with zero Vite `> 500 kB` warnings while preserving 100% production bundle isolation (0 leaks of `TeacherBuilder`, `teacherBank`, `save-test`, or `exercise/**/*.json`, and Mermaid remains strictly lazy).
- **Trade-off:** Students navigating from `#/` to `#/t/:token` incur one brief Suspense boundary while `TestRunner`, `katex-vendor`, and `rich-markdown` fetch in parallel (subsequently cached by content hash).
