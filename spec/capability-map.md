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

## Spec Index

- `spec/SPEC-test-package.md` — Module spec for `test-package` *(implemented)*
- `spec/SPEC-exam-runner.md` — Module spec for `exam-runner` *(implemented)*
- `spec/SPEC-teacher-builder.md` — Module spec for `teacher-builder` *(implemented)*
