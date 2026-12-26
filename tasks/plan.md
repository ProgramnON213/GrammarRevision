# Implementation Plan: V3 Zen CBT UI Revamp (`exam-zen-ui`, `scorecard-ui`, `teacher-studio-ui`)

Source specs: `spec/SPEC-exam-zen-ui.md`, `spec/SPEC-scorecard-ui.md`, `spec/SPEC-teacher-studio-ui.md` (building on implemented `spec/SPEC-ui-foundation.md`)

## Overview

Complete the V3 **Zen CBT Focus Mode** UI revamp across the three independent downstream modules (`exam-zen-ui`, `scorecard-ui`, `teacher-studio-ui`) on top of the implemented `ui-foundation` tokens, **Be Vietnam Pro** typography, primitives (`Button`, `Card`, `Pill`, `ProgressBar`), and `useShellFocusMode` hook—while keeping all JSON schemas, MOET 2025 grading, `localStorage` V2 persistence, `ExamScorecard` props, and dev-only `TeacherBuilder` bundle isolation strictly intact.

## Architecture Decisions

- **Strictly disjoint per-module file ownership:** Because `exam-zen-ui`, `scorecard-ui`, and `teacher-studio-ui` all depend only on `ui-foundation` and never edit `useExamStore.ts`, `examSession.ts`, `types/*`, `index.css`, `AppShell.tsx`, `App.tsx`, or `components/ui/*`, all three modules can be implemented and unit-tested cleanly in parallel.
- **Backward-compatible `ExamScorecard` boundary:** `TestRunner.tsx` (`exam-zen-ui`) continues invoking `<ExamScorecard result={result} settings={test.settings} onRetake={retakeExam} />` without any prop changes.
- **Pure diagnostic analytics in `scorecardAnalytics.ts`:** Topic/subject accuracy breakdown bars and performance badges are derived purely from `ExamResult.items` and `ExamResult.scoreOutOf10` with zero schema or grading changes.
- **Accessible on-demand `QuestionPalette` modal drawer:** During `phase === "taking"`, `TestRunner` activates `useShellFocusMode(true)`, wraps the view in `flex min-h-screen flex-col` with `flex-1` on the main question area (keeping the sticky dock pinned on short viewports), and provides a sticky bottom dock (`← Trước` | `Câu X/N · Danh sách` | `Tiếp →`) that toggles `QuestionPalette` as a `role="dialog"` `aria-modal="true"` drawer with `Escape`-to-close, `jsdom`-safe focus trapping (`!el.hasAttribute("disabled")` / `aria-hidden !== "true"` — no `offsetParent`), guarded focus restoration (`document.contains`), tile-click auto-close, `aria-current="step"`, and background shortcut suppression while open.
- **Exclusive Sticky Publish Dock in `TeacherBuilder`:** Step 3 retains only the readiness checklist and shareable link card (`Sao chép liên kết`), while publish buttons and save status live exclusively in the sticky bottom publish dock.
- **Zero production bundle leakage:** `TeacherBuilder` remains isolated behind `import.meta.env.DEV ? lazy(() => import("@/pages/TeacherBuilder")) : null` in `App.tsx` and is never imported by any student exam file.

## Dependency Graph

```text
[Completed] ui-foundation (tokens, Be Vietnam Pro, primitives, AppShell focus mode)
    │
    ├──► Milestone 1: exam-zen-ui (AccessGate, ExamIntro, ExamTimer, QuestionAnswerInput, QuestionPalette, SubmitConfirmDialog, TestRunner)
    │
    ├──► Milestone 2: scorecard-ui (scorecardAnalytics, ScoreRing, ExamScorecard, ScorecardReviewItem)
    │
    └──► Milestone 3: teacher-studio-ui (TestMetadataForm, BankQuestionCard, QuestionPicker, TeacherBuilder)
              │
              ▼
         Final Integration, Production Bundle Audit, Live Browser Verification & Spec Sync
```

## Task List

See `tasks/todo.md` for detailed acceptance criteria, verification commands, and disjoint file scopes.

### Completed Prerequisite
- [x] `ui-foundation` implemented (`spec/SPEC-ui-foundation.md`)

### Milestone 1: `exam-zen-ui` (Student Exam Zen CBT Flow)
- [x] Task 1.1: Revamp `AccessGate` and `ExamIntro` with Zen surfaces and 2x2 / 4-col stat grid + TDD (`AccessGate.test.tsx`, `ExamIntro.test.tsx`)
- [x] Task 1.2: Revamp `QuestionAnswerInput` with accented MCQ/Multi-Select keycaps & Emerald/Rose *Đúng/Sai* toggles + TDD (`QuestionAnswerInput.test.tsx`)
- [x] Task 1.3: Revamp `QuestionPalette` (accessible modal drawer), `ExamTimer`, and `SubmitConfirmDialog` (Tab trap & focus return) + TDD (`QuestionPalette.test.tsx`, `SubmitConfirmDialog.test.tsx`)
- [x] Task 1.4: Revamp `TestRunner` with `useShellFocusMode(true)`, unified sticky top bar + `ProgressBar`, centered `max-w-3xl` focus, sticky bottom dock, and shortcut gating + TDD (`TestRunner.test.tsx`)

### Milestone 2: `scorecard-ui` (Visual Score Diagnostics & Review)
- [x] Task 2.1: Implement pure `scorecardAnalytics.ts` (performance tiers, topic/subject grouping, SVG ring metrics) + TDD (`scorecardAnalytics.test.ts`)
- [x] Task 2.2: Implement `ScoreRing` and revamp `ScorecardReviewItem` with color-coded Zen semantic cards + TDD (`ScorecardReviewItem.test.tsx`)
- [x] Task 2.3: Revamp `ExamScorecard` with `ScoreRing`, topic breakdown bars, semantic review tabs, copy/print/retake parity, and Dark-Mode `@media print` readability (`index.css` token resets + `print:` overrides) + TDD (`ExamScorecard.test.tsx`)

### Milestone 3: `teacher-studio-ui` (Dev-Only Teacher Studio & Sticky Publish Dock)
- [x] Task 3.1: Revamp `TestMetadataForm` and `BankQuestionCard` with Zen tokens and dark-mode select/input contrast + TDD (`TestMetadataForm.test.tsx`, `BankQuestionCard.test.tsx`)
- [x] Task 3.2: Revamp `QuestionPicker` with Zen cascading filters, bulk bar, and accessible ordered list controls + TDD (`QuestionPicker.test.tsx`)
- [x] Task 3.3: Revamp `TeacherBuilder` with sticky bottom publish dock (count, points, readiness pill, `Tải JSON`, `Lưu vào public/tests/`, `Mở xem trước`) + TDD (`TeacherBuilder.test.tsx`)

### Final Verification & Sync
- [x] Task 4.1: Full Gate 1 + Gate 2 pass (`npm run test`, `npm run check`, `npm run lint`, `npm run build`) + `workspace/dist/assets/` bundle isolation audit
- [x] Task 4.2: Live browser verification (Desktop + Mobile, Light + Dark) across `#/`, `#/t/<token>`, and `#/teacher`
- [x] Task 4.3: Update `spec/capability-map.md`, `spec/SPEC-*.md` statuses to `implemented`, and sync `tasks/plan.md` & `tasks/todo.md`

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Keyboard shortcuts (`1`–`9`, `F`, `ArrowLeft`/`ArrowRight`) firing while `QuestionPalette` drawer is open or while typing | Medium | Gate shortcuts on `!showSubmitDialog && !showPaletteDrawer` plus modifier & `INPUT`/`TEXTAREA`/`SELECT`/`isContentEditable` checks in `TestRunner.tsx` |
| `useShellFocusMode(true)` remaining active when transitioning from `taking` to `submitted` | High | Pass `loadStatus === "ready" && phase === "taking" && Boolean(test)` to `useShellFocusMode` and test transition explicitly in `TestRunner.test.tsx` |
| Topic breakdown division-by-zero or messy multi-subject labels | Medium | Guard `maxPoints <= 0` in `scorecardAnalytics.ts`, clamp percentages to `0..100`, and only prefix `subject` when multiple subjects or a distinct item subject exist |
| Sticky bottom publish dock overlapping Step 3 card controls on short viewports | Low | Add `pb-28` bottom padding on `TeacherBuilder` outer container and verify in both Desktop and Mobile viewports |
| Accidental production bundle leakage of `TeacherBuilder` or `exercise/**/*.json` | Critical | Keep `TeacherBuilder` strictly behind `import.meta.env.DEV` + `lazy()` in `App.tsx` and audit `workspace/dist/assets/*.js` after `npm run build` |

## Open Questions

None.
