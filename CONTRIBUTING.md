# Contributing

Contributions to the codebase, documentation, and multi-subject question banks are welcome.

## Local Setup

Requires **Node.js 24+** (or Node `>= 22.22.2` to match `jsdom@31`).

```bash
cd workspace
npm install
npm run dev
```

- Student Access Gate: `http://localhost:5173/#/`
- Sample Multi-Subject Exam: `http://localhost:5173/#/t/sample-multi-subject`
- Dev-Only Teacher Studio: `http://localhost:5173/#/teacher`

## Adding or Editing Question Banks

1. Place subject banks under `exercise/<subject>/<topic>.json` (for example `exercise/math/`, `exercise/chemistry/`, `exercise/english/`).
2. Each item must satisfy the `Question` schema (`mcq`, `multi_select`, or `true_false`; see `README.md` and `docs/decisions/ADR-006-backward-compatible-multi-type-question-schema.md`).
3. Validate every bank file automatically with Vitest:

```bash
cd workspace
npm run test -- questionBanks
```

> **Note:** `exercise/**/*.json` is strictly dev-only and is never bundled into production builds (`workspace/dist/`).

## Quality Gates Before Opening a PR

Run all checks from `workspace/`:

```bash
npm run check   # TypeScript strict check (src/, dev/, vite.config.ts)
npm run lint    # ESLint
npm run test    # Vitest unit, UI, middleware security, and JSON bank schema suites
npm run build   # Production build & bundle isolation verification
npm audit --audit-level=high
```

## Architectural Rules to Preserve

- **Hash routing only** (`#/` / `#/t/:token` / dev-only `#/teacher`) so GitHub Pages subpath hosting works without server rewrites.
- **No public test catalog** — students only load `./tests/<token>.json` for a token they hold.
- **Zero production leakage** — never import `TeacherBuilder` or `exercise/**/*.json` outside `import.meta.env.DEV`.
- **XSS-safe rich content** — all Markdown, KaTeX, SVG, and Mermaid output must pass through `sanitizeRichHtml()`.
- Keep `spec/` and `docs/decisions/` updated for any schema or architectural change.
