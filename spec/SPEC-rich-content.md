# Spec: `rich-content` — V1

Status: implemented
Module id: `rich-content` (see `spec/capability-map.md`)
Depends on: —

## Objective

Provide a self-contained, XSS-safe rich-content rendering module (`<RichContent />` + pure parsing/sanitization utilities) so any test question stem, Vietnamese Đúng/Sai statement, answer option, or explanation can display rich academic content across all subjects (Mathematics, Physics, Chemistry, Biology, Informatics, English, etc.):

- **LaTeX math & chemistry** (inline `$...$` / `\(...\)`, display `$$...$$` / `\[...\]`, and `mhchem` chemistry notation `\ce{...}` / `\pu{...}`) rendered cleanly via KaTeX without crashing on syntax typos or falsely parsing currency like `\$5` / `$5 and $10`.
- **Markdown & GFM tables** (headings, bold/italic, ordered/unordered lists, blockquotes, inline/fenced code, and horizontally scrollable responsive tables with LaTeX inside table cells).
- **Mermaid diagrams** (fenced ```` ```mermaid ```` blocks) strictly **lazy-loaded** so tests without diagrams download 0 KB of Mermaid code.
- **Static images & sanitized inline SVG diagrams** (relative `./tests/assets/...` or `https://...` images, plus raw `<svg>...</svg>` or fenced ```` ```svg ```` diagrams) hardened against XSS.
- **Light/dark theme & print compatibility**, matching the app's CSS custom properties (`--paper`, `--ink`, `--muted`, `--accent`, `--border`) and `@media print` scorecard rules.

Both downstream V2 modules (`exam-runner-v2` and `teacher-builder-v2`) consume `<RichContent />` as their single rendering boundary.

## Tech Stack

- React 18, TypeScript 5.8 (`strict: true`), Vite 6.4 (`base: "./"`), Tailwind CSS 3 (`cn()`)
- **Approved new runtime dependencies** (from Phase 0 approval):
  - `katex` — LaTeX math rendering (`katex.renderToString`, `katex/contrib/mhchem` for chemistry `\ce{...}` / `\pu{...}`, and `katex/dist/katex.min.css`)
  - `marked` — Markdown & GFM table parsing
  - `dompurify` — Strict HTML, MathML, and inline SVG XSS sanitization
  - `mermaid` — Diagram rendering, **strictly dynamically imported** (`import("mermaid")`) inside `MermaidDiagram.tsx`
- **Approved new dev/test dependencies** (0 bytes production bundle):
  - `@types/katex`, `@types/dompurify`
  - `jsdom` (for Vitest DOM sanitization/rendering tests via `// @vitest-environment jsdom`)

## Commands

Run all commands from `workspace/`:
- Install dependencies: `npm install`
- Dev server: `npm run dev`
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Lint: `npm run lint` (`eslint .`)
- Production build: `npm run build` (`tsc -b && vite build`)

## Project Structure

Files owned or modified by `rich-content`:

```text
workspace/
├── package.json                                → Adds katex, marked, dompurify, mermaid + dev types & happy-dom
└── src/
    ├── index.css                               → Imports katex/dist/katex.min.css + .rich-content typography, GFM table, code, SVG, and @media print rules
    ├── utils/
    │   ├── richContent.ts                      → Pure pipeline: segment splitting (mermaid/svg/html), math/mhchem protection + KaTeX rendering, marked GFM parse, DOMPurify XSS sanitization, URL safety filter
    │   ├── richContent.test.ts                 → Comprehensive unit tests (LaTeX, mhchem, currency edge cases, GFM tables, inline vs block mode, mermaid extraction, SVG & XSS sanitization, broken LaTeX fallback)
    │   └── mermaidRenderer.ts                  → Pure serialized dynamic import("mermaid") renderer with strict securityLevel and DOMPurify SVG sanitization
    └── components/
        └── rich/
            ├── RichContent.tsx                 → Public React component (<RichContent content={...} inline={...} className={...} />)
            ├── RichContent.test.tsx            → Unit tests for inline/block rendering and ordered HTML + Mermaid segments
            ├── MermaidDiagram.tsx              → Async lazy-loaded Mermaid component (theme sync via MutationObserver, Vietnamese loading/error fallback)
            └── MermaidDiagram.test.ts          → Unit tests verifying strict config, sanitization, and non-throwing error fallback
```

## Public Interface Contract

This is the boundary contract consumed by `exam-runner-v2` and `teacher-builder-v2`.

### Pure Utilities (`workspace/src/utils/richContent.ts`)

```ts
export type RichContentSegment =
  | { kind: "html"; html: string }
  | { kind: "mermaid"; code: string };

export type ParseRichContentOptions = {
  /**
   * When true, renders short single-line content (such as MCQ options or Đúng/Sai
   * statements) without outer block <p> wrappers when no block constructs
   * (tables, lists, code fences, display math, mermaid, or multi-paragraph breaks)
   * are present. Defaults to false.
   */
  inline?: boolean;
};

/**
 * Parses Markdown, GFM tables, LaTeX math ($...$, $$...$$, \(...\), \[...\]),
 * static images, sanitized inline SVG (raw <svg> or ```svg fences), and
 * extracts ```mermaid fences into separate lazy-rendered segments.
 * Never throws on malformed Markdown or LaTeX.
 */
export function parseRichContent(
  input: string,
  options?: ParseRichContentOptions
): RichContentSegment[];

/**
 * Returns true if the content contains any rich syntax (LaTeX, Markdown tables,
 * formatting, images, SVG, or Mermaid) — useful for quick inspection or previews.
 */
export function hasMermaidBlock(input: string): boolean;

/**
 * Validates whether an image/link URL is allowed (relative path, http:, https:,
 * or safe raster data:image/png|jpeg|gif|webp;base64,...). Rejects javascript:,
 * vbscript:, data:text/html, and data:image/svg+xml.
 */
export function isSafeMediaUrl(url: string): boolean;
```

### React Component (`workspace/src/components/rich/RichContent.tsx`)

```tsx
export type RichContentProps = {
  content: string;
  inline?: boolean;
  className?: string;
};

export function RichContent({ content, inline = false, className }: RichContentProps): JSX.Element;
```

### Functional Specification

#### 1. Math Delimiter & Protection Rules
- **Protected regions first:** Fenced code blocks (```` ```...``` ````) and inline code spans (`` `...` ``) are protected before math scanning so `$HOME`, `` `$x$` ``, or code snippets are never parsed as LaTeX.
- **Supported LaTeX delimiters:**
  - Display math (`displayMode: true`): `$$...$$` and `\[...\]`.
  - Inline math (`displayMode: false`): `$...$` and `\(...\)`.
  - Escaped dollar signs (`\$`) render as literal `$` and do not open or close math.
  - Currency protection for `$...$`: opening `$` must NOT be followed immediately by whitespace; closing `$` must NOT be preceded by whitespace and must NOT be followed immediately by an ASCII digit (e.g., `"Giá là $5 và $10"` stays plain text; `"$x^2 + 2x + 1 = 0$"`, `"$a$"`, `"$\frac{1}{2}$"` render as KaTeX).
- **Order of operations (prevents Markdown mangling):** `katex/contrib/mhchem` is loaded alongside `katex` (enabling `\ce{2H2 + O2 -> 2H2O}` and `\pu{9.8 m/s^2}`). Math expressions are rendered with `katex.renderToString(expr, { displayMode, throwOnError: false, strict: "ignore" })` and replaced with opaque placeholders *before* `marked` parses Markdown, so underscores (`$a_1 + a_2$`) and asterisks (`$a*b*c$`) inside formulas are never corrupted into `<em>`.
- **Error resilience:** Invalid LaTeX (e.g., `$\unknowncmd{1}$` or unclosed braces) never throws; KaTeX renders its non-throwing error fallback inline (`#cc0000` / themed error highlight).

#### 2. Markdown & GFM Tables
- Parsed via `marked` with `{ gfm: true, breaks: false }`.
- Supports bold, italic, strikethrough, inline code, fenced code blocks, ordered/unordered lists, blockquotes, links, horizontal rules, and GFM tables (including column alignment and LaTeX inside table cells).
- Every rendered `<table>` is wrapped in `<div class="rc-table-wrap">` (`overflow-x: auto`) so wide tables scroll horizontally without causing page-level horizontal overflow.
- External links (`http://`, `https://`) automatically receive `target="_blank" rel="noopener noreferrer"`.

#### 3. Inline Mode (`inline={true}`)
- Designed for MCQ options, Multi-select options, and Đúng/Sai statement rows rendered inside flex `<button>`/`<label>` containers.
- When `inline === true` and the input contains no block constructs (no blank-line paragraph breaks, no fenced blocks, no GFM table pipes+separator, no list/blockquote prefixes, no display math `$$`/`\[`), renders using `marked.parseInline` wrapped in a `<span>` so text and inline LaTeX align vertically with option badges (`A`, `B`, `C`, `D`).
- If an option *does* contain a block construct (e.g., a table, display math, or Mermaid diagram), `<RichContent inline />` gracefully falls back to block rendering inside a `<div class="rich-content rich-content-inline">`.

#### 4. Static Images & Sanitized Inline SVG
- **Static images:** Markdown `![alt](src)` and `<img src="..." alt="..." />` are supported.
  - Allowed `src`: relative paths (`./tests/assets/...`, `tests/assets/...`, `assets/...`), `https://`, `http://`, and raster base64 (`data:image/(png|jpeg|jpg|gif|webp);base64,...`).
  - Blocked `src`: `javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml` (removed during sanitization).
  - Rendered with `loading="lazy"` and `.rich-content img { max-width: 100%; height: auto; }`.
- **Inline SVG:** Authors may include raw `<svg ...>...</svg>` directly in Markdown OR inside a fenced ```` ```svg ```` block (the fence is unwrapped into an inline SVG container and passed through the exact same `DOMPurify` pipeline).
- **Strict XSS Sanitization (`DOMPurify`):**
  - Enabled profiles: `{ html: true, svg: true, mathMl: true }` (preserving KaTeX HTML + MathML + KaTeX/author SVGs).
  - Explicitly forbidden tags: `script`, `style`, `iframe`, `object`, `embed`, `form`, `input`, `textarea`, `select`, `button`, `foreignObject`, `animate`, `animateMotion`, `animateTransform`, `set`, `meta`, `link`, `base`.
  - All `on*` event attributes (`onload`, `onerror`, `onclick`, etc.) and unsafe URI schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`) are stripped.
  - External `<use href="http...">` / `<image href="http...">` inside SVGs are stripped (local fragment `#id` allowed).

#### 5. Lazy-Loaded Mermaid Diagrams (`MermaidDiagram.tsx`)
- Fenced ```` ```mermaid ```` blocks are extracted into `{ kind: "mermaid", code }` segments by `parseRichContent()`.
- `MermaidDiagram.tsx` imports Mermaid **exclusively** via dynamic `import("mermaid")` inside an async effect/loader singleton, guaranteeing:
  - Vite emits Mermaid into a separate async chunk (`dist/assets/mermaid-*.js`).
  - Tests with zero Mermaid blocks never load or execute Mermaid.
- Initialized with `{ startOnLoad: false, securityLevel: "strict", theme }` where `theme` tracks the active app theme (`document.documentElement.classList.contains("dark") ? "dark" : "default"`, updated via `MutationObserver` on `<html class="...">`).
- Each diagram uses a unique render ID (`useId()`-derived safe alphanumeric ID).
- Rendered SVG from Mermaid is sanitized via `DOMPurify` (same SVG policy) before insertion.
- **Loading & error states (Vietnamese copy):**
  - While loading/rendering: subtle neutral placeholder (`Đang tải sơ đồ...`).
  - On Mermaid syntax/render error: accessible error callout (`Không thể hiển thị sơ đồ Mermaid`) with a collapsible/compact code block showing the raw Mermaid source (escaped as text), never throwing an uncaught React error.

#### 6. Theme & Print Styling (`workspace/src/index.css`)
- Uses existing CSS custom properties (`--ink`, `--muted`, `--border`, `--card`, `--accent`, `--accent-2`) so tables, blockquotes, code blocks, inline SVG strokes (`currentColor`), and Mermaid wrappers adapt seamlessly between Light and Dark themes.
- Under `@media print`:
  - `.rc-table-wrap` removes horizontal clipping (`overflow: visible`), tables/diagrams/SVGs set `break-inside: avoid`, and borders use crisp dark print strokes so `window.print()` scorecards & review sheets look publication-ready.

## Code Style

Pure TypeScript parsing and sanitization in `utils/richContent.ts` separated from React rendering in `components/rich/`, matching the architecture of `testPackage.ts` and `examSession.ts`:

```ts
export function hasMermaidBlock(input: string): boolean {
  return /(^|\n)```mermaid[ \t]*\r?\n/.test(input);
}
```

Component code uses `useMemo` for `parseRichContent`, `cn()` from `@/lib/utils`, and strict TypeScript types (`"strict": true`).

## Testing Strategy

- **Framework:** Vitest (`npm run test` from `workspace/`) with `jsdom` enabled per test file (`// @vitest-environment jsdom`) for DOMPurify/DOM assertions.
- **Unit tests (`workspace/src/utils/richContent.test.ts`):**
  - **Plain text & inline mode:** plain string in `inline: true` has no outer `<p>`; multi-paragraph or table falls back cleanly.
  - **LaTeX math & chemistry:** inline `$x^2 + 1$`, `\(...\)`, display `$$...$$`, `\[...\]`, chemistry `$\ce{2H2 + O2 -> 2H2O}$` / `$\pu{9.8 m/s^2}$`, underscores/asterisks inside math (`$a_1 + a_2$`, `$a*b*c$`) are NOT mangled by Markdown.
  - **Currency & code protection:** `\$100`, `"Giá $5 và $10"`, `` `$x$` ``, and fenced code blocks containing `$x$` stay literal text/code.
  - **Malformed LaTeX:** unclosed/invalid commands do not throw and return sanitized fallback HTML.
  - **GFM tables:** renders `<table>`, `<thead>`, `<tbody>` inside `.rc-table-wrap`, including LaTeX inside cells.
  - **Mermaid extraction:** extracts one or multiple ```` ```mermaid ```` blocks in exact document order alongside surrounding HTML segments; ignores `mermaid` mentions inside inline code.
  - **Static images & SVG:** allows `./tests/assets/fig1.png`, `https://...`, raster `data:image/png;base64,...`; allows raw `<svg>` and ```` ```svg ```` fences.
  - **XSS security suite:** strips `<script>`, `<img src=x onerror=alert(1)>`, `<a href="javascript:alert(1)">`, `<svg onload=alert(1)>`, `<svg><foreignObject><script>alert(1)</script></foreignObject></svg>`, `<iframe src="...">`, and `<img src="data:image/svg+xml;base64,...">`.
- **Component/loader unit tests (`workspace/src/components/rich/MermaidDiagram.test.ts`):**
  - Verifies Mermaid initialization passes `securityLevel: "strict"` and `startOnLoad: false`.
  - Verifies render errors return a safe error state without throwing.
- **Production bundle verification (`npm run build`):**
  - Confirm `mermaid` is emitted as a separate lazy chunk and NOT imported eagerly by the main entry chunk (`index-*.js`).
  - Confirm KaTeX CSS and fonts resolve cleanly under `base: "./"`.
  - Confirm zero `exercise/*.json` or `TeacherBuilder` leakage.

## Boundaries

- **Always:**
  - Sanitize every HTML/SVG string with `DOMPurify` before rendering via `dangerouslySetInnerHTML`.
  - Keep `mermaid` behind a dynamic `import("mermaid")` so it never enters the initial bundle.
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` from `workspace/`.
- **Ask first:**
  - Adding any additional npm packages beyond the 4 approved runtime packages (`katex`, `marked`, `dompurify`, `mermaid`) + `@types/*` + `jsdom`.
- **Never:**
  - Render unsanitized HTML or SVG from question JSON or Mermaid output.
  - Set Mermaid `securityLevel` to anything looser than `"strict"`.
  - Import `exercise/` files inside `rich-content`.

## Success Criteria

1. `parseRichContent()` and `<RichContent />` render plain text, Markdown, GFM tables, inline & display KaTeX LaTeX (including `mhchem` `\ce{...}` / `\pu{...}`), static images, sanitized inline SVG (raw `<svg>` and ```` ```svg ````), and lazy-loaded Mermaid diagrams cleanly in both Light and Dark themes.
2. All XSS test vectors (script tags, event handlers, `javascript:` URLs, SVG `foreignObject`, `data:image/svg+xml`, `iframe`) are completely neutralized by automated Vitest tests.
3. Currency strings (`$5 và $10`, `\$100`), inline code (`` `$x$` ``), and malformed LaTeX never mis-render as broken math or crash the app.
4. `npm run build` places `mermaid` in a lazy async chunk (not eagerly loaded by the main entry JS bundle) and bundles KaTeX assets with relative `./` paths for GitHub Pages.
5. `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`.

## Out of Scope (Deferred)

- **Interactive geometry / plotting engines (JSXGraph, Desmos, Plotly, Chart.js):** Deferred to V3; V2 covers diagrams via Mermaid, static images, and sanitized inline SVG.
- **Audio/video embeds (`<audio>`, `<video>`) for English listening tests:** Deferred to V3.
- **Integrating `<RichContent />` into `TestRunner`, `ExamScorecard`, and `TeacherBuilder`:** Handled in `exam-runner-v2` and `teacher-builder-v2`.

## Open Questions

None — resolved during review:
1. Enable `katex/contrib/mhchem` right away (bundled in `katex`, ~6 KB gzipped, zero extra package) so Chemistry equations (`\ce{...}`, `\pu{...}`) work out of the box.
