# Spec Delta: `exam-zen-ui` — V3

Status: implemented
Module id: `exam-zen-ui` (see `spec/capability-map.md`)
Depends on: `ui-foundation`
Supersedes layout/styling of: `spec/SPEC-exam-runner.md`, `spec/SPEC-exam-runner-v2.md` (visual & ergonomics layer only; schemas, grading, and storage remain unchanged)

## Objective

Revamp the student exam entry and active exam-taking experience to **Zen CBT Focus Mode** with **Be Vietnam Pro** typography (`ui-foundation`):

- **Clean `AccessGate` & `ExamIntro`:** Replace translucent glass inputs and the 6-pill metadata wall on `ExamIntro` with crisp solid Zen surfaces, a single subject pill above the title, and a clean **2x2 (mobile) / 4-column (desktop) stat grid** (`Số câu hỏi`, `Tổng điểm`, `Thời gian`, `Chế độ xem lại` — explicitly showing `test.settings.allowRetake ? "Cho phép làm lại" : "Chỉ làm 1 lần"` as the sub-label of `Chế độ xem lại`).
- **Distraction-free Focus Mode during active exam taking:** When `loadStatus === "ready" && phase === "taking"`, `TestRunner` activates `useShellFocusMode(true)` so `AppShell` collapses its outer header and padding, giving `TestRunner` a single **unified sticky top exam bar** (test title, student name & completion summary, tabular countdown `ExamTimer`, `Nộp bài` CTA) with an edge-to-edge thin live `ProgressBar` directly underneath.
- **Single-column Question Focus:** Center the active question card (`max-w-3xl`) with one subtle metadata eyebrow (`Câu X / N · Dạng câu · Y điểm`) and an accessible flag toggle button (`aria-pressed`).
- **Semantic Answer Controls:**
  - **MCQ & Multi-Select:** Crisp accented selected border/surface (`--accent` / `--accent-soft`), solid letter badge (`A`–`D`...), and desktop shortcut `<kbd>` keycaps rendered **only for `optIdx < 9`** (hidden on small mobile screens, matching the `1–9` shortcut handler).
  - **Vietnamese *Đúng / Sai* (`true_false`):** Distinct Emerald (`--ok-solid` + `<Check />` + `Đúng`) and Rose (`--bad-solid` + `<X />` + `Sai`) semantic toggles with soft row tinting and canonical `a/b/c/d` ordering preserved.
- **Sticky Bottom Navigation Dock & On-Demand `QuestionPalette` Drawer:** Replace the persistent desktop side palette with a unified sticky bottom dock (`← Trước` | `Câu X/N · Danh sách` | `Tiếp →` / `Kiểm tra & Nộp bài`) that toggles an accessible modal `QuestionPalette` drawer on both desktop and mobile (`role="dialog"`, `aria-modal="true"`, `Escape`-to-close, focus restoration, `aria-current="step"`, and complete/partial/flagged indicators).

## Tech Stack

- React 18, TypeScript 5.8 (`strict: true`), Zustand 5 (`useExamStore`), Tailwind CSS 3.4 + CSS custom properties from `spec/SPEC-ui-foundation.md`
- Lucide React icons, `<RichContent />` (`katex`, `marked`, `DOMPurify`, lazy `mermaid`)
- Vitest 4 + `jsdom` for unit and interaction tests
- **No new npm dependencies**

## Commands

Run all commands from `workspace/`:
- Dev server: `npm run dev`
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Focused tests: `npm run test -- AccessGate ExamIntro QuestionAnswerInput QuestionPalette TestRunner`
- Lint: `npm run lint` (`eslint .`)
- Production build: `npm run build` (`tsc -b && vite build`)

## Project Structure

Files owned exclusively by `exam-zen-ui` (strictly disjoint from `scorecard-ui` and `teacher-studio-ui`):

```text
workspace/src/
├── hooks/
│   ├── useModalDialog.ts                    → Shared Escape, jsdom-safe Tab focus trap, and guarded focus-restoration hook for modal dialogs
│   └── useModalDialog.test.tsx              → Unit tests for focus trap, Escape handling, callback ref stability, and detached-trigger guard
├── pages/
│   ├── AccessGate.tsx                       → Zen card, solid input + --focus-ring, --bad error state
│   ├── AccessGate.test.tsx                  → Unit tests for token/URL extraction and validation alerts
│   ├── TestRunner.tsx                       → useShellFocusMode(true) when taking, sticky top exam bar + ProgressBar, centered max-w-3xl card, sticky bottom nav dock, drawer coordination
│   └── TestRunner.test.tsx                  → Extended tests for focus mode, drawer open/Escape, shortcut gating, and timeout auto-submit
└── components/exam/
    ├── ExamIntro.tsx                        → Single subject pill + 2x2 / 4-col stat grid + Zen form input
    ├── ExamIntro.test.tsx                   → Unit tests for stat grid, MOET 2025 notice, required name validation
    ├── ExamTimer.tsx                        → Solid Zen pill with font-mono tabular-nums & --bad low-time state
    ├── QuestionAnswerInput.tsx              → Accented MCQ/Multi-Select with <kbd> keycaps + Emerald/Rose Đúng/Sai toggles
    ├── QuestionAnswerInput.test.tsx         → Unit tests for all 3 question types, ARIA roles, and semantic states
    ├── QuestionPalette.tsx                  → Accessible on-demand modal drawer with Escape/focus management & tile states
    ├── QuestionPalette.test.tsx             → Unit tests for dialog ARIA, aria-current="step", partial/flagged labels, Escape & focus return
    ├── SubmitConfirmDialog.tsx              → Zen solid modal surface, Tab trapping/focus return & semantic warning tokens
    └── SubmitConfirmDialog.test.tsx         → Unit tests for modal ARIA, Tab trap, Escape close, focus restoration & summary warnings
```

**Strictly untouched shared contracts:**
- `workspace/src/stores/useExamStore.ts`
- `workspace/src/utils/examSession.ts` & `workspace/src/utils/examStorage.ts`
- `workspace/src/types/grammar.ts` & `workspace/src/types/test.ts`
- `workspace/src/components/exam/ExamScorecard.tsx` (owned by `scorecard-ui`; called by `TestRunner.tsx` via unchanged `{ result, settings, onRetake }` props)

## Interface & Accessibility Contract

### 1. `TestRunner` Focus-Mode Lifecycle

- `TestRunner` calls `useShellFocusMode(loadStatus === "ready" && phase === "taking" && Boolean(test))`.
- Entering `intro`, `submitted`, `error`, or unmounting `TestRunner` automatically restores the outer `AppShell` header and container padding.
- During `phase === "taking"`, `TestRunner` uses a `flex min-h-screen flex-col` outer wrapper with `flex-1` on the main `max-w-3xl` question area so `sticky bottom-0` on the bottom navigation dock stays pinned to the bottom even on short viewports.
- `TestRunner` closes `showPaletteDrawer` (`setShowPaletteDrawer(false)`) inside `handleTimerExpire` and the `[token]` reset `useEffect` (matching `setShowSubmitDialog(false)`).
- `ExamScorecard` continues to be invoked identically:
  ```tsx
  <ExamScorecard result={result} settings={test.settings} onRetake={retakeExam} />
  ```

### 2. `QuestionPalette` Drawer Contract

```tsx
export type QuestionPaletteProps = {
  questionOrder: QuestionId[];
  questionMap: ReadonlyMap<QuestionId, Question>;
  currentIndex: number;
  answers: Record<QuestionId, StudentAnswer>;
  flaggedIds: QuestionId[];
  onSelectQuestion: (index: number) => void;
  isOpen?: boolean;
  onClose?: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
};
```

- When `isOpen === false`, `QuestionPalette` renders `null`.
- When `isOpen === true` (or omitted for standalone rendering):
  - Renders a bottom-sheet modal dialog (`role="dialog"`, `aria-modal="true"`, `aria-labelledby="question-palette-title"`).
  - Moves focus inside the drawer on open, traps `Tab` / `Shift+Tab` within the drawer when `onClose` is provided (filtering focusable elements using `!el.hasAttribute("disabled")` and `el.getAttribute("aria-hidden") !== "true"` and `tabIndex >= 0` — **never** `el.offsetParent !== null`, which is always `null` in `jsdom`), closes on `Escape` (`event.preventDefault()`), backdrop click, or close button, and returns focus only when `returnFocusRef?.current && document.contains(returnFocusRef.current)` so timeout transitions do not focus a detached element.
  - Clicking a question tile calls `onSelectQuestion(index)` and closes the drawer (`onClose?.()`).
  - Each question tile (`min-h-[40px] min-w-[40px]`) sets `aria-current={isCurrent ? "step" : undefined}` and a descriptive Vietnamese `aria-label` (`Câu N, đã làm | làm dở (X/Y ý) | chưa làm[, đã đánh dấu][, đang xem]`).
  - Visual states:
    - `complete`: solid `bg-[color:var(--accent)] text-[color:var(--accent-fg)] border border-[color:var(--accent)]`
    - `partial`: dashed `border border-dashed border-[color:var(--warn-border)] bg-[color:var(--warn-soft)] text-[color:var(--warn)]` + bottom bar
    - `unanswered`: `border border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)]`
    - `isCurrent`: `ring-2 ring-[color:var(--focus-ring)] ring-offset-2 ring-offset-[color:var(--card)]`
    - `isFlagged`: amber flag corner badge (`bg-[color:var(--warn-solid)] text-[color:var(--warn-fg)]`)

### 3. Keyboard Shortcuts & Input Gating

During `phase === "taking"`:
- Global shortcuts (`ArrowLeft`, `ArrowRight`, `f`/`F`, `1`–`9` for non-`true_false`) are **disabled** whenever:
  - `showSubmitDialog === true`
  - `showPaletteDrawer === true`
  - `event.ctrlKey || event.metaKey || event.altKey` is pressed
  - `event.target` is an `INPUT`, `TEXTAREA`, `SELECT`, or `isContentEditable` element.

## Code Style

```tsx
// Semantic Đúng / Sai radio toggle using ui-foundation tokens
<button
  type="button"
  role="radio"
  aria-checked={isTrue}
  aria-label={`Mệnh đề ${stmt.id}: Đúng`}
  onClick={() => onSetTrueFalse(stmt.id, true)}
  className={cn(
    "inline-flex min-h-[38px] min-w-[76px] items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]",
    isTrue
      ? "border-[color:var(--ok-solid)] bg-[color:var(--ok-solid)] text-[color:var(--ok-fg)]"
      : "border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)] hover:bg-[color:var(--subtle)]"
  )}
>
  {isTrue && <Check size={13} aria-hidden="true" />}
  <span>Đúng</span>
</button>
```

## Testing Strategy

- **TDD order:** Write/extend `*.test.tsx` alongside each slice before finalizing component code.
- **New & updated test suites:**
  - `AccessGate.test.tsx`: valid hash navigation, invalid input alert & `aria-invalid`.
  - `ExamIntro.test.tsx`: 4-stat grid accuracy, MOET 2025 notice toggle, required student name validation.
  - `QuestionAnswerInput.test.tsx`: `radiogroup`/`radio` for MCQ, `group`/`checkbox` for Multi-Select, desktop `<kbd>` keycaps, Emerald/Rose *Đúng/Sai* toggles with `aria-checked`.
  - `QuestionPalette.test.tsx`: drawer open/close, `aria-modal`, `aria-current="step"`, partial/flagged labels, `Escape` & focus restoration.
  - `SubmitConfirmDialog.test.tsx`: modal ARIA, `Tab` trap, `Escape` close, focus restoration, and summary counts/warnings.
  - `TestRunner.test.tsx`: `AppShell` header collapse during `taking` and restoration on `submitted`, bottom dock & drawer interaction, shortcut suppression while drawer or submit dialog is open, timeout auto-submit.

## Boundaries

- **Always:**
  - Use `ui-foundation` CSS custom properties (`--card`, `--subtle`, `--border`, `--accent*`, `--ok*`, `--bad*`, `--warn*`, `--focus-ring`) — zero hardcoded light/dark hexes or legacy `bg-black/5` / `bg-white/75` glass styles.
  - Meet WCAG 2.2 AA touch targets (`>= 24x24` px, `40–48px` on primary interactive rows) and ≥ 4.5:1 contrast.
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` in `workspace/`.
- **Ask first:**
  - Changing `useExamStore`, `examSession.ts`, `examStorage.ts`, or `ExamScorecardProps`.
- **Never:**
  - Import `TeacherBuilder` or `exercise/**/*.json` from student exam modules.
  - Reorder `true_false` statements when `shuffleOptions` is enabled (`ADR-007`).

## Success Criteria

1. `AccessGate` and `ExamIntro` use Zen solid surfaces and a clean 2x2 / 4-col stat grid with zero pill walls.
2. During `phase === "taking"`, `AppShell` header collapses cleanly and `TestRunner` renders the unified sticky top exam bar, thin `ProgressBar`, centered `max-w-3xl` question card, subtle metadata eyebrow, semantic answer controls, and sticky bottom navigation dock.
3. Clicking `Câu X/N · Danh sách` opens `QuestionPalette` drawer cleanly on both desktop and mobile with `Escape`-to-close, focus return, `aria-current="step"`, and complete/partial/flagged indicators.
4. All unit tests, `tsc -b --noEmit`, `eslint .`, and `vite build` pass with zero regressions.

## Out of Scope (Deferred)

- Scorecard circular ring and topic breakdown bars → `spec/SPEC-scorecard-ui.md`.
- Teacher Builder sticky publish dock → `spec/SPEC-teacher-studio-ui.md`.

## Open Questions

None.
