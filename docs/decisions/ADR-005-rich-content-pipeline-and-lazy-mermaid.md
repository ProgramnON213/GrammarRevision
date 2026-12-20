# ADR-005: Client-Side Rich-Content Rendering Pipeline with KaTeX/mhchem, DOMPurify, and Lazy Mermaid

## Status
Accepted

## Date
2026-12-19

## Context
Evolving the platform from English-only grammar drills into a multi-subject exam app (Mathematics, Physics, Chemistry, Biology, Informatics, English) requires safely rendering academic notation inside question stems, Vietnamese Đúng/Sai statements, answer options, and explanations:
- **Math & chemistry notation:** Inline (`$...$`, `\(...\)`) and display (`$$...$$`, `\[...\]`) LaTeX plus chemistry equations (`\ce{2H2 + O2 -> 2H2O}`, `\pu{9.8 m/s^2}`), without breaking currency text (`$5 và $10`, `\$100`) or code spans (`` `$HOME` ``).
- **Tables & diagrams:** GitHub Flavored Markdown (GFM) tables (with LaTeX inside cells), static images (`./tests/assets/...`), inline SVG diagrams, and fenced ```` ```mermaid ```` diagrams.
- **Strict XSS defense:** Test JSON files are treated as untrusted input at module boundaries; rendering HTML and inline SVG via `dangerouslySetInnerHTML` must block script execution, event handlers, SVG `<foreignObject>`, `javascript:`/`vbscript:`/`data:image/svg+xml` URIs, and external SVG `<use>`/`<image>` loads.
- **Bundle budget on GitHub Pages:** Mermaid is ~180–250 kB gzipped; text-only or math-only tests should not pay that download cost.
- **Option-row alignment & print fidelity:** MCQ and Đúng/Sai option rows need inline rendering without `<p>` block margins, while scorecards must print cleanly via `@media print`.

## Decision
1. **Placeholder-protected LaTeX before Markdown (`workspace/src/utils/richContent.ts`):**
   - Split ```` ```mermaid ```` fences into separate `{ kind: "mermaid", code }` segments and unwrap ```` ```svg ```` fences into `.rc-svg-wrap` blocks.
   - Protect fenced/inline code spans first (slicing line-by-line in $O(N)$ and preserving unmatched multi-backtick runs verbatim), then render LaTeX + `katex/contrib/mhchem` (`throwOnError: false, strict: "ignore", trust: false, maxExpand: 200, maxSize: 100`) behind per-call collision-free sentinel placeholders *before* running `marked` (GFM enabled) so underscores (`$a_1 + a_2$`) and asterisks inside formulas are never mangled into Markdown emphasis and literal sentinel text cannot hijack restoration.
   - Handle escaped backslashes (`\\`) before math delimiters (`\\$x$`, `\\[`) and apply Pandoc-style `$...$` currency boundary rules (no whitespace after opening `$`, no whitespace before closing `$`, no ASCII digit immediately after closing `$`).
   - Support an `inline` mode (`marked.parseInline`) for single-line options/statements that automatically upgrades to block layout when block constructs (tables, lists, display math, SVG, Mermaid) appear.
2. **Unified `DOMPurify` XSS boundary (`sanitizeRichHtml`):**
   - Configure `DOMPurify` with `USE_PROFILES: { html: true, svg: true, mathMl: true }` (preserving KaTeX MathML/HTML/SVG fractions and safe author SVGs) and `ADD_TAGS: ["use"]`.
   - Forbid `script`, `style`, `iframe`, `object`, `embed`, `form`, `input`, `textarea`, `select`, `button`, `foreignObject`, SVG animation tags, `meta`, `link`, and `base`, plus `FORBID_ATTR: ["srcset"]`.
   - Enforce `isSafeMediaUrl()` / `isSafeLinkUrl()` (rejecting ASCII control-character obfuscation) via `DOMPurify` attribute hooks on `<img src>` and `<a>` (`href` and `xlink:href`), restrict SVG `<use>`/`<image>`/`<feImage>` `href`/`xlink:href` to local `#fragment` IDs, strip unsafe inline CSS (`url(...)`, `@import`, `expression(...)`, `position: fixed/sticky`, and non-KaTeX `position: absolute`), harden external links with `target="_blank" rel="noopener noreferrer"`, and default images to `loading="lazy"`.
3. **Strictly lazy-loaded, serialized Mermaid (`workspace/src/utils/mermaidRenderer.ts`, `MermaidDiagram.tsx`):**
   - Load Mermaid exclusively via dynamic `import("mermaid")` (zero static imports anywhere in `src/`).
   - Serialize concurrent `mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme })` + `mermaid.render()` calls through a promise queue so multiple diagrams on one page do not race on global Mermaid state, sync theme with `<html class="dark">` via `MutationObserver`, sanitize returned SVGs through `sanitizeRichHtml()`, and render a non-throwing Vietnamese error fallback on syntax failures.
4. **DOM test environment (`jsdom`):**
   - Use `jsdom` (dev-only, `// @vitest-environment jsdom`) instead of `happy-dom` for DOMPurify unit tests, after verifying that `happy-dom@21`'s `NodeIterator` aborts traversal when `DOMPurify@3.5.1` detaches nodes during sanitization.

## Alternatives Considered

### `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex` + `rehype-sanitize`
- **Pros:** Pure React AST rendering without `dangerouslySetInnerHTML`.
- **Cons:** Larger combined dependency graph (~50+ kB gzipped before KaTeX), extra configuration friction to allow safe inline SVG alongside KaTeX MathML/HTML, and harder to reuse as a pure string-returning pipeline shared with Mermaid SVG sanitization.
- **Rejected:** `marked` (~12 kB) + `dompurify` (~7 kB) + `katex` is smaller, faster, and gives one shared XSS sanitization gate for Markdown HTML, inline SVG, and Mermaid SVG.

### MathJax 3 instead of KaTeX
- **Pros:** Slightly broader exotic LaTeX macro coverage.
- **Cons:** Significantly heavier runtime/bundle footprint and slower synchronous rendering for dense exam pages.
- **Rejected:** KaTeX + `katex/contrib/mhchem` covers K-12 and university STEM notation at a fraction of the size and latency.

### Static import of Mermaid
- **Pros:** Simpler component code with no async loading state.
- **Cons:** Adds ~180–250 kB gzipped to the initial JS bundle for every student, even on English grammar or pure math tests.
- **Rejected:** Dynamic `import("mermaid")` keeps initial load size flat when diagrams are unused.

## Consequences
- **Zero eager cost for Mermaid:** Production builds keep `mermaid` out of the entry bundle (`0` static imports enforced in verification).
- **Relative KaTeX fonts for GitHub Pages:** Importing `katex/dist/katex.min.css` through Vite (`base: "./"`) emits relative font paths with zero hardcoded `/assets/` URLs.
- **Auditable security boundary:** Every untrusted HTML/SVG string passes through `sanitizeRichHtml()`, backed by 23 unit tests in `richContent.test.ts`, 4 renderer tests in `MermaidDiagram.test.ts`, and 2 component tests in `MermaidDiagram.test.tsx`.
- **Trade-off:** Interactive geometry/graphing calculators (JSXGraph, Desmos) and audio embeds remain out of scope for V2 and can be added as additional segment kinds later without changing the `<RichContent />` prop contract.
