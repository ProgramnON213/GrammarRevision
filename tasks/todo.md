# Task Checklist: V3 Zen CBT UI Revamp (`exam-zen-ui`, `scorecard-ui`, `teacher-studio-ui`)

Source plan: `tasks/plan.md` | Source specs: `spec/SPEC-exam-zen-ui.md`, `spec/SPEC-scorecard-ui.md`, `spec/SPEC-teacher-studio-ui.md`

Prerequisite completed: `ui-foundation` (`spec/SPEC-ui-foundation.md`)

---

## Milestone 1: `exam-zen-ui`

### Task 1.1: Revamp `AccessGate` and `ExamIntro` (TDD)

**Description:** Write `workspace/src/pages/AccessGate.test.tsx` and `workspace/src/components/exam/ExamIntro.test.tsx` first, then revamp `AccessGate.tsx` and `ExamIntro.tsx` to use solid Zen surfaces, `--focus-ring`, `--bad` alerts, and a clean 2x2 / 4-col stat grid (`Số câu hỏi`, `Tổng điểm`, `Thời gian`, `Chế độ xem lại`) instead of the 6-pill wall.

**Acceptance criteria:**
- [x] `AccessGate.tsx` extracts valid tokens/URLs and navigates via hash, shows `--bad` `role="alert"` and `aria-invalid="true"` on invalid input, and uses solid Zen inputs with `--focus-ring` and `>= 44px` controls.
- [x] `ExamIntro.tsx` renders at most one subject `Pill` above the title plus the 2x2 (mobile) / 4-col (desktop) stat grid with accurate `tabular-nums` values (including `allowRetake` sub-label `"Cho phép làm lại"` vs `"Chỉ làm 1 lần"` in `Chế độ xem lại`), conditional MOET 2025 note, and accessible required-name validation.
- [x] `AccessGate.test.tsx` and `ExamIntro.test.tsx` pass 100%.

**Verification:**
- [x] `npm run test -- AccessGate ExamIntro` (from `workspace/`)

**Dependencies:** `ui-foundation`

**Files likely touched:**
- `workspace/src/pages/AccessGate.tsx`
- `workspace/src/pages/AccessGate.test.tsx`
- `workspace/src/components/exam/ExamIntro.tsx`
- `workspace/src/components/exam/ExamIntro.test.tsx`

---

### Task 1.2: Revamp `QuestionAnswerInput` (TDD)

**Description:** Write `workspace/src/components/exam/QuestionAnswerInput.test.tsx` first, then revamp `QuestionAnswerInput.tsx` with accented MCQ & Multi-Select option cards, desktop `<kbd>` shortcut keycaps (`1`–`9`, `hidden sm:inline-flex`), and distinct Emerald (`--ok-solid` + check icon + `Đúng`) vs. Rose (`--bad-solid` + X icon + `Sai`) semantic toggles for `true_false`.

**Acceptance criteria:**
- [x] MCQ renders `role="radiogroup"` / `role="radio"` with `aria-checked`, accented selected state, and desktop `<kbd>` keycaps (`optIdx < 9` only).
- [x] Multi-Select renders `role="group"` / `role="checkbox"` with `aria-checked`, selected count, and desktop `<kbd>` keycaps (`optIdx < 9` only).
- [x] `true_false` preserves canonical `a/b/c/d` ordering and renders Emerald `Đúng` (check icon) and Rose `Sai` (X icon) `role="radio"` toggles with `aria-checked` and soft row highlights.
- [x] `QuestionAnswerInput.test.tsx` passes 100%.

**Verification:**
- [x] `npm run test -- QuestionAnswerInput` (from `workspace/`)

**Dependencies:** `ui-foundation`

**Files likely touched:**
- `workspace/src/components/exam/QuestionAnswerInput.tsx`
- `workspace/src/components/exam/QuestionAnswerInput.test.tsx`

---

### Task 1.3: Revamp `QuestionPalette` Drawer, `ExamTimer` & `SubmitConfirmDialog` (TDD)

**Description:** Write `workspace/src/components/exam/QuestionPalette.test.tsx` first, then revamp `QuestionPalette.tsx` as an accessible on-demand modal drawer (`isOpen`, `onClose`, `returnFocusRef`, `role="dialog"`, `aria-modal="true"`, `Escape`-to-close, focus trapping & restoration, `aria-current="step"`, complete/partial/flagged indicators) and update `ExamTimer.tsx` & `SubmitConfirmDialog.tsx` to Zen tokens.

**Acceptance criteria:**
- [x] `QuestionPalette` renders `null` when `isOpen={false}` and a bottom-sheet `role="dialog"` `aria-modal="true"` when `isOpen={true}`, handling `Escape`, backdrop click, tile-click auto-close (`onSelectQuestion` + `onClose`), `jsdom`-safe focus trap (without `offsetParent`), `document.contains`-guarded focus return, `aria-current="step"`, and partial/flagged ARIA labels.
- [x] `ExamTimer` uses solid `--subtle` / `--bad-soft` Zen pills with `font-mono tabular-nums`; `SubmitConfirmDialog` uses solid `--card` surface, `Tab` trap + focus return, and semantic warning tokens.
- [x] `QuestionPalette.test.tsx` and `SubmitConfirmDialog.test.tsx` pass 100%.

**Verification:**
- [x] `npm run test -- QuestionPalette SubmitConfirmDialog` (from `workspace/`)

**Dependencies:** `ui-foundation`

**Files likely touched:**
- `workspace/src/components/exam/QuestionPalette.tsx`
- `workspace/src/components/exam/QuestionPalette.test.tsx`
- `workspace/src/components/exam/ExamTimer.tsx`
- `workspace/src/components/exam/SubmitConfirmDialog.tsx`
- `workspace/src/components/exam/SubmitConfirmDialog.test.tsx`

---

### Task 1.4: Revamp `TestRunner` Zen Focus Mode & Sticky Dock (TDD)

**Description:** Extend `workspace/src/pages/TestRunner.test.tsx` first, then update `TestRunner.tsx` to call `useShellFocusMode(loadStatus === "ready" && phase === "taking" && Boolean(test))`, render the unified sticky top exam bar + thin live `ProgressBar`, centered `max-w-3xl` question card with single subtle eyebrow (`Câu X / N · Dạng câu · Y điểm`) + flag button, sticky bottom nav dock (`← Trước` | `Câu X/N · Danh sách` | `Tiếp →`), on-demand `QuestionPalette` drawer, and shortcut suppression when drawer/dialog/input is active.

**Acceptance criteria:**
- [x] Outer `AppShell` header collapses during `phase === "taking"` (`flex min-h-screen flex-col` + `flex-1` main wrapper) and restores automatically on `phase === "submitted"` or unmount; `handleTimerExpire` and `[token]` reset close `showPaletteDrawer`.
- [x] Sticky top exam bar displays title, student/completion summary, `ExamTimer`, `Nộp bài`, and edge-to-edge live `ProgressBar`.
- [x] Sticky bottom dock toggles `QuestionPalette` drawer cleanly; `1–9`, `F`, `ArrowLeft`, `ArrowRight` shortcuts are ignored while drawer or submit dialog is open or when focused inside inputs/textareas/selects/modifiers.
- [x] `TestRunner.test.tsx` passes 100% (including timeout auto-submit & scorecard transition).

**Verification:**
- [x] `npm run test -- AccessGate ExamIntro QuestionAnswerInput QuestionPalette SubmitConfirmDialog TestRunner` (from `workspace/`)

**Dependencies:** Tasks 1.1, 1.2, 1.3

**Files likely touched:**
- `workspace/src/pages/TestRunner.tsx`
- `workspace/src/pages/TestRunner.test.tsx`

---

## Milestone 2: `scorecard-ui`

### Task 2.1: Pure `scorecardAnalytics.ts` Utility (TDD)

**Description:** Write `workspace/src/utils/scorecardAnalytics.test.ts` first, then implement `workspace/src/utils/scorecardAnalytics.ts` providing `getPerformanceBadge`, `computeTopicBreakdowns` (auto-grouped from `result.items` with zero schema changes), and `getScoreRingMetrics`.

**Acceptance criteria:**
- [x] Performance tiers map clamped `scoreOutOf10` cleanly across all 5 bands (`Xuất sắc`, `Giỏi`, `Khá`, `Trung bình`, `Cần cố gắng`).
- [x] `computeTopicBreakdowns` handles single-subject, multi-subject (guarding `Boolean(subject)` before `"${subject} · ${category}"`), MOET 2025 partial points, and `maxPoints === 0` safely.
- [x] `getScoreRingMetrics` computes exact SVG `circumference` and `dashOffset` with safe clamping (`!Number.isFinite(scoreOutOf10)` → `0`, `radius <= 0` → `0`).
- [x] `scorecardAnalytics.test.ts` passes 100%.

**Verification:**
- [x] `npm run test -- scorecardAnalytics` (from `workspace/`)

**Dependencies:** `ui-foundation`

**Files likely touched:**
- `workspace/src/utils/scorecardAnalytics.ts`
- `workspace/src/utils/scorecardAnalytics.test.ts`

---

### Task 2.2: `ScoreRing` & Color-Coded `ScorecardReviewItem` (TDD)

**Description:** Write `workspace/src/components/exam/ScorecardReviewItem.test.tsx` first, then implement `ScoreRing.tsx` (accessible SVG circular score ring) and revamp `ScorecardReviewItem.tsx` using semantic Zen tokens (`--ok*`, `--warn*`, `--bad*`, `--subtle`, `--border`), semantic status pills, and color-coded left borders across `mcq`, `multi_select`, and `true_false`.

**Acceptance criteria:**
- [x] `ScoreRing` renders an accessible `role="img"` SVG ring with `tabular-nums` `fill="currentColor"` (`text-[color:var(--ink)] print:text-[#141210]`) score text and semantic stroke color (including `print:stroke-[#18181b]` for `accent`).
- [x] `ScorecardReviewItem` renders color-coded status borders and `<Pill tone=...>` badges for `correct`, `partial`, `incorrect`, and `unanswered`, preserving `<RichContent />`, per-statement notes, and Dark-Mode `print:` dark-on-white classes.
- [x] `ScorecardReviewItem.test.tsx` passes 100%.

**Verification:**
- [x] `npm run test -- ScorecardReviewItem` (from `workspace/`)

**Dependencies:** Task 2.1

**Files likely touched:**
- `workspace/src/components/exam/ScoreRing.tsx`
- `workspace/src/components/exam/ScorecardReviewItem.tsx`
- `workspace/src/components/exam/ScorecardReviewItem.test.tsx`

---

### Task 2.3: Revamp `ExamScorecard` (TDD)

**Description:** Write `workspace/src/components/exam/ExamScorecard.test.tsx` first, then revamp `ExamScorecard.tsx` (preserving exact `{ result, settings, onRetake }` props) to display `ScoreRing`, performance badge, raw points, topic/subject accuracy breakdown bars, semantic review filter tabs (`Tất cả`, `Chưa đạt tối đa`, `Đúng hoàn toàn`), and intact `.no-print` / clipboard / print / retake / hidden-explanations behavior.

**Acceptance criteria:**
- [x] `ExamScorecardProps` remains 100% compatible with `TestRunner.tsx`.
- [x] Renders SVG ring, performance badge, exact `"Tự động nộp khi hết giờ"` `tone="bad"` `Pill` on timeout, raw points, topic breakdown bars, semantic filter tabs with `aria-selected`, and Dark-Mode `print:` dark-on-white overrides (paired with `@media print` `:root, .dark:root` token resets in `workspace/src/index.css`).
- [x] Preserves `formatSummaryText(result)` copy + `aria-live="polite"`, `window.print()`, `allowRetake`, and `showExplanations` gating.
- [x] `ExamScorecard.test.tsx` passes 100%.

**Verification:**
- [x] `npm run test -- scorecardAnalytics ScorecardReviewItem ExamScorecard` (from `workspace/`)

**Dependencies:** Tasks 2.1, 2.2

**Files likely touched:**
- `workspace/src/components/exam/ExamScorecard.tsx`
- `workspace/src/components/exam/ExamScorecard.test.tsx`

---

## Milestone 3: `teacher-studio-ui`

### Task 3.1: Revamp `TestMetadataForm` & `BankQuestionCard` (TDD)

**Description:** Write `workspace/src/components/teacher/TestMetadataForm.test.tsx` and `workspace/src/components/teacher/BankQuestionCard.test.tsx` first, then update both components with Zen solid surfaces, `--focus-ring`, `--ok`/`--bad` token feedback, and crisp bank card selection/detail expansion.

**Acceptance criteria:**
- [x] `TestMetadataForm` uses solid `--card`/`--subtle` inputs, `--focus-ring`, `--ok`/`--bad` token validation text, and preserves `1..300` time-limit clamping and all setting callbacks.
- [x] `BankQuestionCard` uses semantic `--accent`/`--accent-soft` selected border/fill, `--ok` answer previews, `aria-pressed` toggle, and `aria-expanded` detail panel.
- [x] Both test files pass 100%.

**Verification:**
- [x] `npm run test -- TestMetadataForm BankQuestionCard` (from `workspace/`)

**Dependencies:** `ui-foundation`

**Files likely touched:**
- `workspace/src/components/teacher/TestMetadataForm.tsx`
- `workspace/src/components/teacher/TestMetadataForm.test.tsx`
- `workspace/src/components/teacher/BankQuestionCard.tsx`
- `workspace/src/components/teacher/BankQuestionCard.test.tsx`

---

### Task 3.2: Revamp `QuestionPicker` (TDD)

**Description:** Write `workspace/src/components/teacher/QuestionPicker.test.tsx` first, then update `QuestionPicker.tsx` with Zen solid selects/search inputs (fixing dark-mode select styling), semantic summary pills, clean bulk action bar, and accessible ordered-list move/remove buttons.

**Acceptance criteria:**
- [x] All 5 cascading filters (`subject`, `type`, `category`, `subcategory`, `search`) use solid Zen `--card` surfaces and `--focus-ring`.
- [x] Bulk add (`Thêm ngẫu nhiên`, `Thêm tất cả đang lọc`, `Xóa toàn bộ đã chọn`) and ordered list (`ArrowUp`, `ArrowDown`, `X`) controls have accessible labels and clean contrast.
- [x] `QuestionPicker.test.tsx` passes 100%.

**Verification:**
- [x] `npm run test -- QuestionPicker` (from `workspace/`)

**Dependencies:** Task 3.1

**Files likely touched:**
- `workspace/src/components/teacher/QuestionPicker.tsx`
- `workspace/src/components/teacher/QuestionPicker.test.tsx`

---

### Task 3.3: Revamp `TeacherBuilder` & Sticky Publish Dock (TDD)

**Description:** Write `workspace/src/pages/TeacherBuilder.test.tsx` first, then revamp `TeacherBuilder.tsx` with Zen surfaces, `--warn`/`--ok`/`--bad` readiness indicators, and the sticky bottom publish dock (selected count, total points, readiness pill, `Tải JSON`, `Lưu vào public/tests/`, `Mở xem trước` once saved) with bottom clearance (`pb-28`) and zero production bundle leakage.

**Acceptance criteria:**
- [x] Sticky bottom publish dock exclusively owns `Tải JSON`, `Lưu vào public/tests/`, `Mở xem trước` (`#/t/<token>`), and the single `role="status"` / `role="alert"` save live region, alongside live selected count, total points (`tabular-nums`), and readiness `Pill`.
- [x] Step 3 retains only the readiness checklist, validation error (if any), and shareable link copy card (`Sao chép liên kết`) without duplicate publish buttons or live regions.
- [x] `TeacherBuilder.test.tsx` passes 100%.

**Verification:**
- [x] `npm run test -- TestMetadataForm BankQuestionCard QuestionPicker TeacherBuilder` (from `workspace/`)

**Dependencies:** Tasks 3.1, 3.2

**Files likely touched:**
- `workspace/src/pages/TeacherBuilder.tsx`
- `workspace/src/pages/TeacherBuilder.test.tsx`

---

## Final Verification & Completion

### Task 4.1: Full Verification Suite & Production Bundle Isolation Audit
- [x] `npm run test`, `npm run check`, `npm run lint`, and `npm run build` pass from `workspace/`
- [x] Production `workspace/dist/assets/` audit confirms zero `TeacherBuilder`, `/__dev/save-test`, or `exercise/` question bank leakage, and `TestRunner` / `mermaid` remain lazy-split from initial entry chunk

### Task 4.2: Live Browser Verification (Desktop + Mobile, Light + Dark)
- [x] Verify `#/` (`AccessGate`), `#/t/<token>` (intro, active taking with collapsed focus header & palette drawer, submission scorecard with SVG ring & topic breakdown), and dev-only `#/teacher` (filters, cards, sticky publish dock) in desktop and mobile viewports across Light and Dark themes with zero console/runtime errors

### Task 4.3: Status Sync
- [x] Update `spec/SPEC-exam-zen-ui.md`, `spec/SPEC-scorecard-ui.md`, `spec/SPEC-teacher-studio-ui.md`, and `spec/capability-map.md` to `implemented`, and sync `tasks/plan.md` & `tasks/todo.md`
