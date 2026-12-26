<div align="center">

# Đề Thi Trực Tuyến

**Static, link-isolated Vietnamese multi-subject online testing platform — deployed on GitHub Pages with zero backend.**

[![Deploy to GitHub Pages](https://github.com/ProgramnON213/GrammarRevision/actions/workflows/deploy.yml/badge.svg)](https://github.com/ProgramnON213/GrammarRevision/actions/workflows/deploy.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-059669?style=flat)](https://programnon213.github.io/GrammarRevision/)
[![Version](https://img.shields.io/badge/version-3.0.0-18181b?style=flat)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat)](workspace/tsconfig.json)

[**Open Student Access Gate ↗**](https://programnon213.github.io/GrammarRevision/) · [**Try Multi-Subject STEM & English Demo ↗**](https://programnon213.github.io/GrammarRevision/#/t/sample-multi-subject) · [**Try English Past Simple Demo ↗**](https://programnon213.github.io/GrammarRevision/#/t/sample-past-simple)

</div>

---

## Live Demos

Students never see a public test directory — each exam opens only from its direct token link (`#/t/<token>`):

| Demo Exam | Question Types & Rich Content | Direct Link |
|---|---|---|
| **Multi-Subject V2 Demo** (Math, Chemistry, English) | `mcq`, `multi_select`, MOET 2025 `true_false`, KaTeX, `mhchem`, GFM tables, inline SVG, lazy Mermaid | [Open `#/t/sample-multi-subject` ↗](https://programnon213.github.io/GrammarRevision/#/t/sample-multi-subject) |
| **English Past Simple V1 Demo** | Classic single-choice MCQ (100% V1 backward compatibility) | [Open `#/t/sample-past-simple` ↗](https://programnon213.github.io/GrammarRevision/#/t/sample-past-simple) |
| **Student Access Gate** | Paste a teacher's link or enter a test code manually | [Open `#/` ↗](https://programnon213.github.io/GrammarRevision/) |

---

## Key Features

- **Zen CBT Focus Mode (Light & Dark):** Distraction-free exam experience built with **Be Vietnam Pro** typography (clean Vietnamese diacritics), high-contrast solid surfaces, a single sticky exam bar + live progress bar, keyboard shortcuts (`1`–`9`, `←`/`→`, `F`), and an accessible on-demand Question Palette drawer (`Escape`, focus trap, partial/flagged indicators).
- **MOET 2025 Multi-Type Grading:** Auto-grades single-choice (`mcq`), multi-select (`multi_select`), and Vietnamese **Đúng / Sai** (`true_false`) with MOET 2025 progressive partial scoring (`0% / 10% / 25% / 50% / 100%` for 4-statement items) normalized to a 10-point scale.
- **Rich Academic Content (XSS-Hardened):** Renders Markdown, responsive GFM tables, KaTeX LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), chemistry equations (`\ce{...}`, `\pu{...}`), static images, sanitized inline SVG, and lazy-loaded Mermaid diagrams — all sanitized through `DOMPurify`.
- **Visual Scorecard & Print-Ready PDF:** Displays an SVG circular `ScoreRing` (thang 10), Vietnamese performance tier badges (`Xuất sắc` → `Cần cố gắng`), topic/subject accuracy breakdown bars, review filter tabs, clipboard summary export, and dark-mode-safe `@media print` styling.
- **Resilient Local Persistence:** In-progress answers, shuffled question/option order, flags, and countdown deadlines survive page refreshes in `localStorage` (`azota-exam-v2:<token>`) with zero server tracking.
- **Dev-Only Teacher Studio (`#/teacher`):** Localhost exam composer loading `exercise/<subject>/*.json` with 5 cascading filters, live rich-content previews, random sampling, one-click save to `workspace/public/tests/<token>.json`, and verified **zero** leakage into production builds.

---

## Architecture Overview

```mermaid
flowchart LR
  subgraph Local["Local Teacher Workflow (vite dev only)"]
    Banks["exercise/<subject>/*.json"] --> Studio["Teacher Studio (#/teacher)"]
    Studio -- "POST /__dev/save-test" --> Tests["workspace/public/tests/<token>.json"]
  end

  subgraph Prod["Static Production Build (GitHub Pages)"]
    Tests -- "git push -> CI gates" --> GH["GitHub Pages Static Host"]
    GH --> Gate["Access Gate (#/)"]
    Gate -- "#/t/<token>" --> Runner["Lazy TestRunner + KaTeX + Mermaid"]
    Runner <--> LS["Browser localStorage (azota-exam-v2)"]
  end
```

---

## For Teachers: Create & Publish a Test in 3 Minutes

**Prerequisite:** Node.js `24+` (or `>= 22.22.2`).

```bash
git clone https://github.com/ProgramnON213/GrammarRevision.git
cd GrammarRevision/workspace
npm install
npm run dev
```

1. Open **`http://localhost:5173/#/teacher`** in your browser.
2. Fill in the test title, subject, time limit, shuffle/review rules, and unguessable token (or click **Tạo mã mới**).
3. Filter `exercise/**/*.json` by subject, question type, category, subcategory, or search keyword; pick questions manually or use **Thêm ngẫu nhiên**.
4. Click **Lưu vào public/tests/** in the sticky bottom publish dock, then click **Mở xem trước** to test it live at `#/t/<token>`.
5. Commit `workspace/public/tests/<token>.json` and push to `main` — GitHub Actions automatically validates schema/lint/tests/security and publishes to GitHub Pages.
6. Share the generated `#/t/<token>` link with students.

---

## Question Bank JSON Format

Author question banks under `exercise/<subject>/<topic>.json` (for example `exercise/math/`, `exercise/chemistry/`, `exercise/english/`). Every bank is automatically schema-tested by `npm run test`.

```json
[
  {
    "type": "mcq",
    "subject": "Toán",
    "category": "Hàm số",
    "subcategory": "Cực trị",
    "points": 0.25,
    "question": "Giá trị cực đại của $f(x) = -x^2 + 4x$ bằng bao nhiêu?",
    "options": ["$2$", "$4$", "$6$", "$8$"],
    "correctAnswer": "$4$",
    "explanation": "Ta có $f(x) = -(x - 2)^2 + 4 \\le 4$."
  },
  {
    "type": "multi_select",
    "subject": "Toán",
    "category": "Số học",
    "subcategory": "Số nguyên tố",
    "points": 0.5,
    "question": "Chọn **tất cả** các số nguyên tố:",
    "options": ["$2$", "$9$", "$13$", "$21$"],
    "correctAnswers": ["$2$", "$13$"],
    "explanation": "$2$ và $13$ chỉ chia hết cho $1$ và chính nó."
  },
  {
    "type": "true_false",
    "subject": "Hóa học",
    "category": "Hóa vô cơ",
    "subcategory": "Dung dịch & pH",
    "points": 1,
    "question": "Xét dung dịch $\\ce{HCl}$ ($\\text{pH} = 1$) ở $25^\\circ\\text{C}$:",
    "statements": [
      { "id": "a", "text": "Làm quỳ tím hóa đỏ.", "correct": true },
      { "id": "b", "text": "Có môi trường kiềm.", "correct": false },
      { "id": "c", "text": "Phản ứng trung hòa với $\\ce{NaOH}$.", "correct": true },
      { "id": "d", "text": "Không dẫn điện.", "correct": false }
    ],
    "explanation": "$\\ce{HCl}$ là chất điện li mạnh có tính axit."
  }
]
```

> Omitting `"type"` defaults to `"mcq"`, omitting `"points"` defaults to `1`, and omitting `statements[].id` auto-assigns `"a"`, `"b"`, `"c"`, `"d"`… (full V1 compatibility).

---

## Development Commands

Run all commands from `workspace/`:

| Command | Description |
|---|---|
| `npm install` | Install frontend and dev tooling dependencies |
| `npm run dev` | Start Vite dev server (enables `#/teacher` and `POST /__dev/save-test`) |
| `npm run check` | TypeScript strict type-check (`tsc -b --noEmit` across `src/`, `dev/`, `vite.config.ts`) |
| `npm run lint` | Run ESLint across `workspace/` |
| `npm run test` | Run all 32 Vitest suites (227 unit, UI, middleware security, and JSON schema tests) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run build` | Type-check and build production static bundle to `workspace/dist/` |
| `npm run preview` | Preview the built production bundle locally |
| `npm audit --audit-level=high` | Check `package-lock.json` for high/critical vulnerabilities (enforced in CI) |

---

## Performance & Security Highlights

- **Code-split initial load (`#/`):** Initial JS is `~62.3 kB` gzipped (`index` + `react-vendor`) and initial render-blocking CSS is `6.36 kB` gzipped (`katex.min.css`, `katex-vendor`, `rich-markdown`, `TestRunner`, and `mermaid` are all lazy-loaded only when opening a test).
- **Verified bundle isolation:** Production builds contain **0** references to `TeacherBuilder`, `/__dev/save-test`, or `exercise/**/*.json`, and `#/teacher` redirects to `#/` in production.
- **Hardened dev & client boundaries:** `DOMPurify` XSS sanitization on all rich content, `no-referrer` meta policy, strict `localStorage` validation, loopback/CSRF/symlink-safe `POST /__dev/save-test` middleware, and `0` npm audit vulnerabilities. See [SECURITY.md](SECURITY.md) for the full security model.

---

## Tech Stack

- **Frontend:** React 18, TypeScript 5 (`strict: true`), Vite 6, Zustand 5, Tailwind CSS 3, Lucide React, native `hashchange` routing (`useHashRoute`)
- **Rich Content:** KaTeX (+ `mhchem`), `marked` (GFM), `DOMPurify`, lazy-loaded `mermaid`
- **Quality & CI:** Vitest 4 (`jsdom`), ESLint 9, GitHub Actions CI + GitHub Pages (`deploy.yml`)

---

## Project Map & Architecture Decisions

| Area | Location |
|---|---|
| Agent & engineering rules | [.agents/AGENTS.md](.agents/AGENTS.md) |
| Module capability map & specs | [spec/capability-map.md](spec/capability-map.md) · `spec/SPEC-*.md` |
| Architecture Decision Records | [ADR-001](docs/decisions/ADR-001-static-link-isolated-test-delivery.md) · [ADR-002](docs/decisions/ADR-002-dev-only-teacher-builder-and-bundle-isolation.md) · [ADR-003](docs/decisions/ADR-003-azota-exam-session-grading-and-storage.md) · [ADR-004](docs/decisions/ADR-004-native-hashchange-router.md) · [ADR-005](docs/decisions/ADR-005-rich-content-pipeline-and-lazy-mermaid.md) · [ADR-006](docs/decisions/ADR-006-backward-compatible-multi-type-question-schema.md) · [ADR-007](docs/decisions/ADR-007-multi-type-moet-grading-and-storage-v2.md) · [ADR-008](docs/decisions/ADR-008-route-code-splitting-and-vendor-chunking.md) · [ADR-009](docs/decisions/ADR-009-zen-cbt-ui-system-and-decoupled-focus-mode.md) |
| Authoritative question banks (dev-only) | `exercise/<subject>/*.json` (`english/`, `math/`, `chemistry/`) |
| Published static test packages | `workspace/public/tests/<token>.json` |
| Dev-only save middleware | `workspace/dev/saveTestMiddleware.ts` |
| Application source | `workspace/src/` (`pages/`, `components/ui/`, `components/rich/`, `components/exam/`, `components/teacher/`, `hooks/`, `stores/`, `utils/`, `types/`) |

---

## Contributing & License

- Contributions and new subject question banks are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
- Release history is tracked in [CHANGELOG.md](CHANGELOG.md).
- Licensed under the [MIT License](LICENSE).
