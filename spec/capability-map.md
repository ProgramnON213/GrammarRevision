# Capability Map: Azota-Style Test Platform Revamp

Status: approved

## Architecture Summary

Transform the open Grammar Revision Workbook into a static, link-isolated exam platform deployed on GitHub Pages (hash routing via `useHashRoute`):

- Students have **no public catalog**. Visiting `#/` shows only an access gate (enter a test code or paste a test link).
- Each published test is stored as an individual static JSON file at `workspace/public/tests/<token>.json` and loaded dynamically at runtime via `#/t/:token`.
- Production builds (`npm run build`) must **never** bundle `exercise/**/*.json` or the dev-only Teacher Builder.
- Teachers author tests locally in dev mode (`#/teacher`, strictly gated behind `import.meta.env.DEV`) using the existing `exercise/*.json` question banks, then commit the exported `<token>.json` file under `workspace/public/tests/`.

## Modules

| Module id | Responsibility | Depends on |
|---|---|---|
| `test-package` | `TestDefinition` schema (wrapping existing `Question`), token validation & URL extraction, runtime static fetching (`./tests/<token>.json`), and Vitest schema validation for `exercise/` and `workspace/public/tests/` | — |
| `exam-runner` | Student access gate (`#/`), isolated `#/t/:token` Azota-style exam flow (start screen, question navigator palette, free jumping, optional countdown timer, submit-all-at-once grading, `localStorage` draft/attempt persistence, scorecard & explanation review), plus retirement of legacy workbook pages | `test-package` |
| `teacher-builder` | Dev-only (`import.meta.env.DEV`) route (`#/teacher`) to browse `exercise/*.json`, filter/pick/shuffle questions, configure test settings, generate unguessable tokens & shareable `#/t/<token>` links, and export `<token>.json` | `test-package` |

## Build Order

```text
test-package ──┬──→ exam-runner
               └──→ teacher-builder
```

1. `test-package` (foundation contracts and runtime loader)
2. `exam-runner` and `teacher-builder` (can proceed sequentially or in parallel once `test-package` is implemented)

## Spec Index (V1 — Implemented)

- `spec/SPEC-test-package.md` — Module spec for `test-package` *(implemented)*
- `spec/SPEC-exam-runner.md` — Module spec for `exam-runner` *(implemented)*
- `spec/SPEC-teacher-builder.md` — Module spec for `teacher-builder` *(implemented)*

---

# Capability Map: Multi-Subject & Multi-Type Exam Platform (V2)

Status: approved

## Architecture Summary (V2 Evolution)

Evolve the static, link-isolated Azota-style platform from an English-only MCQ workbook/exam tool into a full-Vietnamese, multi-subject exam platform supporting rich academic content (Markdown, GFM tables, KaTeX LaTeX, static images, sanitized inline SVG, and lazy-loaded Mermaid diagrams) and three auto-graded question types (`mcq`, `multi_select`, and Vietnamese `"Đúng Sai"` with MOET 2025 progressive partial scoring), while preserving 100% backward compatibility with V1 `exercise/*.json` banks and published V1 tests (`workspace/public/tests/sample-past-simple.json`).

## V2 Modules

| Module id | Spec Type | Responsibility | Depends on |
|---|---|---|---|
| `rich-content` | New (`SPEC-rich-content.md`) | Reusable `<RichContent />` renderer and pure sanitization pipeline for Markdown, GFM tables, KaTeX LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), static images (`./tests/assets/...`), sanitized inline SVG, and lazy-loaded Mermaid diagrams, with light/dark theme and print support | — |
| `test-package-v2` | Delta (`SPEC-test-package-v2.md`) | Backward-compatible multi-type `Question` schema (`mcq`, `multi_select`, `true_false`), `subject` & per-question `points`, updated validation & deterministic IDs, nested `exercise/<subject>/*.json` schema tests, and multi-subject sample fixture | — |
| `exam-runner-v2` | Delta (`SPEC-exam-runner-v2.md`) | Multi-type student exam UI (MCQ, Multi-select, Vietnamese Đúng/Sai `a/b/c/d`), MOET 2025 progressive & weighted grading, versioned `localStorage` draft/result persistence, `<RichContent />` integration across stems/options/explanations/print, and full Vietnamese student UI | `rich-content`, `test-package-v2` |
| `teacher-builder-v2` | Delta (`SPEC-teacher-builder-v2.md`) | Nested `exercise/<subject>/*.json` bank loading, filtering by subject & question type, live `<RichContent />` preview in question picker, point/weight summary, full Vietnamese Teacher Builder UI, and verified zero production bundle leakage | `rich-content`, `test-package-v2` |

## V2 Build Order

```text
rich-content ─────┬──→ exam-runner-v2
                  │
test-package-v2 ──┼──→ teacher-builder-v2
```

1. `rich-content` and `test-package-v2` (foundations — independent of each other)
2. `exam-runner-v2` and `teacher-builder-v2` (depend on both foundations)

## Spec Index (V2)

- `spec/SPEC-rich-content.md` — Module spec for `rich-content` *(implemented)*
- `spec/SPEC-test-package-v2.md` — Delta spec for `test-package-v2` *(implemented)*
- `spec/SPEC-exam-runner-v2.md` — Delta spec for `exam-runner-v2` *(implemented)*
- `spec/SPEC-teacher-builder-v2.md` — Delta spec for `teacher-builder-v2` *(implemented)*

---

# Capability Map: Zen CBT UI Revamp (V3)

Status: approved

## Architecture Summary (V3 Evolution)

Revamp the platform's visual identity and exam ergonomics to **Zen CBT Focus Mode** with **Be Vietnam Pro** typography across the entire application so Vietnamese diacritics render cleanly with zero font breaks. Replace translucent glassmorphism and radial mesh gradients with high-contrast solid surfaces, introduce a WCAG-compliant semantic color system (Emerald / Rose / Amber), streamline student exam taking into a distraction-free single-column flow with an on-demand Question Palette drawer, enhance the post-submission scorecard with visual score & topic diagnostics, and add a sticky publish dock to the dev-only Teacher Builder—while keeping all JSON schemas, grading logic, hash routing, `localStorage` V2 persistence, and production bundle isolation strictly unchanged.

## V3 Modules

| Module id | Spec Type | Responsibility | Depends on |
|---|---|---|---|
| `ui-foundation` | New (`SPEC-ui-foundation.md`) | Global **Be Vietnam Pro** typography (removing `Fraunces` & `IBM Plex Sans`), Zen CBT light/dark semantic tokens (solid high-contrast surfaces, semantic Emerald/Rose/Amber states, print rules), upgraded shared UI primitives (`Button`, `Card`, `Pill`, `ProgressBar`), and `AppShell` focus-mode support | — |
| `exam-zen-ui` | Delta (`SPEC-exam-zen-ui.md`) | Student Zen CBT flow: cleaner `AccessGate` & `ExamIntro` stat grid, collapsed single sticky exam top bar + live progress bar during active taking, centered single-column question focus, semantic *Đúng* (emerald) / *Sai* (rose) & accented MCQ/Multi-Select controls with keycaps, and sticky bottom nav dock + on-demand `QuestionPalette` drawer | `ui-foundation` |
| `scorecard-ui` | Delta (`SPEC-scorecard-ui.md`) | Post-submission `ExamScorecard` & `ScorecardReviewItem` revamp: circular score ring (thang 10), topic/subject accuracy breakdown bars (computed purely from existing `ExamResult`), semantic status badges, and intact print/PDF & copy-summary support | `ui-foundation` |
| `teacher-studio-ui` | Delta (`SPEC-teacher-studio-ui.md`) | Dev-only (`import.meta.env.DEV`) `TeacherBuilder` revamp: Zen surfaces & typography, improved filter/bank card scannability, and a sticky bottom publish dock (selected count, total points, readiness status, Download JSON, Save & Preview) with zero production bundle leakage | `ui-foundation` |

## V3 Build Order

```text
ui-foundation ──┬──→ exam-zen-ui
                ├──→ scorecard-ui
                └──→ teacher-studio-ui
```

1. `ui-foundation` (shared tokens, font, primitives, shell focus-mode contract)
2. `exam-zen-ui`, `scorecard-ui`, and `teacher-studio-ui` (independent of each other; specified and built sequentially after `ui-foundation`)

## Spec Index (V3)

- `spec/SPEC-ui-foundation.md` — Module spec for `ui-foundation` *(implemented)*
- `spec/SPEC-exam-zen-ui.md` — Delta spec for `exam-zen-ui` *(implemented)*
- `spec/SPEC-scorecard-ui.md` — Delta spec for `scorecard-ui` *(implemented)*
- `spec/SPEC-teacher-studio-ui.md` — Delta spec for `teacher-studio-ui` *(implemented)*
