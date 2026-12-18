# Grammar Exam — Frontend Workspace

This directory contains the Vite + React + TypeScript application for the Azota-style, link-isolated English grammar test platform. See the repository root [README.md](../README.md) and [spec/capability-map.md](../spec/capability-map.md) for full architecture and specifications.

## Local Development

```bash
npm install
npm run dev
```

- Student Access Gate: `#/`
- Direct student test link: `#/t/<token>` (loads `./tests/<token>.json` from `public/tests/`)
- Dev-only Teacher Test Builder: `#/teacher` (loads `../exercise/*.json` in dev mode only; completely excluded from production builds)

## Authoring & Publishing Tests

1. Keep raw question banks in `../exercise/*.json` (validated by Vitest; never bundled into `dist/`).
2. Run `npm run dev` and open `#/teacher` to compose a test and save `<token>.json` to `public/tests/`.
3. Commit `public/tests/<token>.json` and push to `main` to publish via GitHub Pages (`.github/workflows/deploy.yml`).

## Verification

```bash
npm run check   # TypeScript strict type-check (tsc -b --noEmit)
npm run lint    # ESLint check
npm run test    # Vitest unit & schema validation tests
npm run build   # Type-check and build production bundle to dist/
```
