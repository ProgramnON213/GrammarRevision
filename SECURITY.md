# Security Policy

## Architecture & Security Model

This platform is a static, client-side web application hosted on GitHub Pages with no backend database or user accounts:

- **Link isolation (capability URLs):** Published tests live at `workspace/public/tests/<token>.json` with no public catalog or directory index. Anyone with a test URL can access that test JSON (including answer keys used for client-side grading), so test links should be treated as shareable quiz links rather than high-stakes proctored secrets (see `docs/decisions/ADR-001-static-link-isolated-test-delivery.md`).
- **Rich-content XSS defense:** All Markdown, KaTeX/mhchem, inline SVG, and Mermaid outputs pass through `DOMPurify` (`sanitizeRichHtml()` in `workspace/src/utils/richContent.ts`), which strips unsafe URL schemes, `<img srcset>`, external SVG `<a xlink:href>` / `<feImage>`, `foreignObject`, and unsafe inline CSS.
- **Dev-only Teacher Studio isolation:** `TeacherBuilder` and `exercise/**/*.json` are tree-shaken out of production builds (`import.meta.env.DEV`), and `POST /__dev/save-test` runs only under `vite` dev server with loopback `Host`/`Origin`/`Sec-Fetch-Site` checks, `application/json` enforcement, `1 MB` payload caps, schema validation, and symlink-safe path confinement.
- **Privacy:** Student names, in-progress drafts, and submitted scorecards stay exclusively in the student's own browser `localStorage` (`azota-exam-v2:<token>`). No analytics or student PII is transmitted to any server.

## Supported Versions

Security fixes are applied to the latest release on `main`.

## Reporting a Vulnerability

If you discover a security issue (for example, an XSS bypass in `richContent.ts`, a path-traversal bypass in `saveTestMiddleware.ts`, or a production bundle leak):

1. **Do not** open a public issue with exploit details.
2. Use GitHub's **Security Advisories** ("Report a vulnerability") on this repository, or contact the maintainer privately via GitHub.
3. Include minimal reproduction steps, affected file paths, and impact.
