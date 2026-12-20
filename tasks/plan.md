# Implementation Plan: `teacher-builder-v2` (Multi-Subject Filtering, Rich Preview & Vietnamese Teacher Builder)

Source spec: `spec/SPEC-teacher-builder-v2.md` (delta on `spec/SPEC-teacher-builder.md`)

## Overview

Upgrade the dev-only local Teacher Test Builder (`#/teacher`, strictly gated behind `import.meta.env.DEV`) to support nested multi-subject question banks (`exercise/<subject>/*.json`), automatic subject inference, V2 `TestDefinition` emission (`version: 2`, optional `subject`, mixed `mcq`/`multi_select`/`true_false` questions), 5 cascading filters (`Môn học`, `Dạng câu hỏi`, `Chủ đề`, `Chủ đề con`, `Tìm kiếm`), live `<RichContent />` previews with expandable details, live total-points & question-type summaries, and 100% Vietnamese UI — while preserving zero production bundle leakage.

## Architecture Decisions

- **Pure testable bank builder (`buildTeacherBankFromEntries`):** Extract entry parsing, `inferSubjectFromPath()` propagation, issue collection, and deterministic `QuestionId` deduplication into a pure helper in `teacherBank.ts` so it is directly unit-testable without mocking Vite's `import.meta.glob`.
- **V2 test assembly with single validation truth:** Update `buildValidatedTestDefinition()` in `teacherBuilder.ts` to emit `version: 2` and optional trimmed `subject`, still validating every output through `parseTestDefinition()`. Add `summarizeSelectedQuestions()` for consistent points (`roundPoints`) and type-count calculations across `QuestionPicker` and `TeacherBuilder`.
- **Focused, WCAG-compliant `BankQuestionCard`:** Separate individual bank question rendering into `workspace/src/components/teacher/BankQuestionCard.tsx` using a non-interactive card container with sibling `"Thêm"` / `"Đã thêm"` and `"Xem chi tiết"` / `"Thu gọn"` buttons (zero nested buttons), live `<RichContent />` rendering, and `INITIAL_VISIBLE_COUNT = 30` so browsing large banks stays responsive.
- **Unchanged hardened dev save middleware:** `workspace/dev/saveTestMiddleware.ts` already delegates to `parseTestDefinition()`, so adding a V2 multi-type test case to `saveTestMiddleware.test.ts` proves end-to-end V2 save compatibility without weakening CSRF/path-confinement protections.
- **Strict production isolation:** Keep all `TeacherBuilder` and `teacherBank` references behind `import.meta.env.DEV` + lazy import in `App.tsx`, and verify zero leakage in `workspace/dist/assets/*.js`.

## Dependency Graph

```text
Task 1: teacherBank.ts + teacherBank.test.ts (inferSubjectFromPath propagation)
    │
    ▼
Task 2: teacherBuilder.ts + teacherBuilder.test.ts + saveTestMiddleware.test.ts
        (version: 2, subject, summarizeSelectedQuestions, V2 save test)
    │
    ├──► Task 3: TestMetadataForm.tsx + BankQuestionCard.tsx (VI + subject + RichContent preview)
    │         │
    │         ▼
    └──► Task 4: QuestionPicker.tsx + TeacherBuilder.tsx (5 cascading filters + VI builder flow)
              │
              ▼
         Task 5: Full verification (test, check, lint, build + zero-leak audit + dev browser walkthrough)
```

## Task List

See `tasks/todo.md` for full acceptance criteria, verification commands, and file scopes.

### Phase 1: Pure Bank Loader & V2 Builder Utilities (TDD)
- [x] Task 1: Upgrade `teacherBank.ts` to propagate `inferSubjectFromPath()` and add unit tests (`teacherBank.ts`, `teacherBank.test.ts`)
- [x] Task 2: Upgrade `teacherBuilder.ts` to emit `version: 2`, support `subject`, export `summarizeSelectedQuestions()`, and expand `teacherBuilder.test.ts` + `saveTestMiddleware.test.ts`

### Checkpoint: Pure Builder Engine Green
- [x] Focused unit tests pass: `npm run test -- teacherBank teacherBuilder saveTestMiddleware`

### Phase 2: Vietnamese Teacher UI & Live `<RichContent />` Preview
- [x] Task 3: Upgrade `TestMetadataForm.tsx` (Vietnamese + optional `subject` with datalist) and create `BankQuestionCard.tsx` (live `<RichContent />` + expandable detail view)
- [x] Task 4: Upgrade `QuestionPicker.tsx` (5 cascading filters + points/type summary) and `TeacherBuilder.tsx` (Vietnamese UI + subject state + V2 save/preview)

### Checkpoint: Full Suite, Build Isolation & Dev Walkthrough
- [x] Task 5: Run `npm run test`, `npm run check`, `npm run lint`, `npm run build`, audit `workspace/dist/assets/*.js` for zero leaks & lazy Mermaid, and run live dev browser walkthrough (`#/teacher` -> compose -> save -> instant preview `#/t/<token>` -> cleanup)

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Rendering `<RichContent />` across 60+ cards at once causes sluggish typing in search filter | Medium | Reduce `INITIAL_VISIBLE_COUNT` to 30 (with `"Hiển thị tất cả"` button), memoize filtered list, and keep `<RichContent />` detail view collapsed until `"Xem chi tiết"` is clicked |
| Nested `<button>` inside `<button>` when adding `"Xem chi tiết"` on selectable bank cards | Medium (invalid HTML / a11y bug) | Make `BankQuestionCard` an `<article>` container with explicit sibling `"Thêm"` and `"Xem chi tiết"` buttons |
| `TeacherBuilder` or `teacherBank` accidentally imported outside `import.meta.env.DEV` | High (leaks `exercise/` into production) | Verify `App.tsx` lazy guard stays untouched and run the automated `workspace/dist/assets/*.js` leak scan after `npm run build` |
| Temporary test file created during live dev browser save check left behind in `workspace/public/tests/` | Low | Clean up the temporary test JSON immediately after browser preview verification and verify via `git status` |

## Open Questions

None.
