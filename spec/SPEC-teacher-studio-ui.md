# Spec Delta: `teacher-studio-ui` — V3

Status: implemented
Module id: `teacher-studio-ui` (see `spec/capability-map.md`)
Depends on: `ui-foundation`
Supersedes layout/styling of: `spec/SPEC-teacher-builder.md`, `spec/SPEC-teacher-builder-v2.md` (UI & ergonomics layer only; bank loading, validation, token generation, and `/__dev/save-test` middleware remain unchanged)

## Objective

Revamp the dev-only (`import.meta.env.DEV`) Teacher Builder studio (`TeacherBuilder`, `TestMetadataForm`, `QuestionPicker`, `BankQuestionCard`) using `ui-foundation` solid Zen surfaces, semantic tokens, and **Be Vietnam Pro** typography:

- **High-Contrast Zen Form & Filter Ergonomics:** Replace translucent `bg-white/75`, `bg-black/[0.03]`, and dark-mode select overrides with unified solid `--card` / `--subtle` / `--border` surfaces and `--focus-ring` focus indicators across `TestMetadataForm` and `QuestionPicker`.
- **Cleaner Bank & Selected Question Scannability:** Upgrade `BankQuestionCard` and the selected question list in `QuestionPicker` with semantic `--accent` / `--accent-soft` selection highlights, `--ok` answer previews, clean subject/type/points badges (`tabular-nums`), and accessible expand/reorder/remove controls (`>= 24x24` px touch targets).
- **Sticky Bottom Publish Dock:** Add a persistent sticky bottom publish dock to `TeacherBuilder` displaying live selected question count, total points (`tabular-nums`), readiness status `<Pill tone="ok" | "warn">`, the single save feedback live region (`role="status"` / `role="alert"`), `Tải JSON`, `Lưu vào public/tests/`, and `Mở xem trước` (`#/t/<token>`) once saved—while Step 3 retains only the readiness checklist, validation error (if any), and shareable student link card (`Sao chép liên kết`) with no duplicate buttons or live regions, preserving **zero production bundle leakage**.

## Tech Stack

- React 18, TypeScript 5.8 (`strict: true`), Tailwind CSS 3.4 + CSS custom properties from `spec/SPEC-ui-foundation.md`
- Lucide React icons, `<RichContent />`, `useCopyFeedback`, `teacherBank.ts`, `teacherBuilder.ts`
- Vitest 4 + `jsdom`
- **No new npm dependencies**

## Commands

Run all commands from `workspace/`:
- Dev server: `npm run dev`
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Focused tests: `npm run test -- TeacherBuilder TestMetadataForm QuestionPicker BankQuestionCard`
- Lint: `npm run lint` (`eslint .`)
- Production build: `npm run build` (`tsc -b && vite build`)

## Project Structure

Files owned exclusively by `teacher-studio-ui` (strictly disjoint from `exam-zen-ui` and `scorecard-ui`):

```text
workspace/src/
├── pages/
│   ├── TeacherBuilder.tsx                   → Zen studio layout, readiness card, sticky bottom publish dock (count, points, readiness pill, Tải JSON, Lưu vào public/tests/, Mở xem trước)
│   └── TeacherBuilder.test.tsx              → Unit tests for bank summary, validation readiness, sticky dock actions, save & preview link, and error alert
└── components/teacher/
    ├── TestMetadataForm.tsx                 → Solid Zen inputs/textareas, token validity feedback (--ok/--bad), timed toggle, and settings cards
    ├── TestMetadataForm.test.tsx            → Unit tests for required fields, token status, time-limit clamping, settings toggles
    ├── QuestionPicker.tsx                   → Cascading subject/type/category/subcategory/search filters, bulk add/clear, two-pane bank & ordered list
    ├── QuestionPicker.test.tsx              → Unit tests for cascading filters, random/bulk add, reordering, remove/clear
    ├── BankQuestionCard.tsx                 → Scannable Zen bank card with semantic selection & detail expansion
    └── BankQuestionCard.test.tsx            → Unit tests for aria-pressed toggle, aria-expanded details across mcq/multi_select/true_false
```

**Strictly untouched shared contracts:**
- `workspace/src/App.tsx` (already gates `TeacherBuilder` behind `import.meta.env.DEV` + `React.lazy`)
- `workspace/src/utils/teacherBank.ts`, `workspace/src/utils/teacherBuilder.ts`, `workspace/dev/saveTestMiddleware.ts`
- `workspace/src/types/grammar.ts` & `workspace/src/types/test.ts`

## Interface & Behavior Contract

### 1. Component Prop Signatures (Preserved)

- `TeacherBuilder`: default export taking no props (`export default function TeacherBuilder()`).
- `TestMetadataFormProps`, `QuestionPickerProps`, and `BankQuestionCardProps` preserve their exact existing prop contracts.

### 2. Step 3 Card & Sticky Bottom Publish Dock (`TeacherBuilder.tsx`)

- Outer container includes bottom clearance (`pb-28`) so the sticky dock never obscures the bottom of the Step 3 card.
- **Step 3 Card (`3. Lưu, xem trước & chia sẻ`):** retains **only** the 3-item readiness checklist, validation error message (if any), and the shareable student link card (`Sao chép liên kết`). Do **not** render duplicate publish buttons (`Tải JSON`, `Lưu vào public/tests/`, `Mở xem trước`) or duplicate `role="status"` / `role="alert"` save feedback inside Step 3.
- **Sticky Bottom Publish Dock (`sticky bottom-0 z-20 -mx-4 border-t border-[color:var(--border)] bg-[color:var(--card)] px-4 py-3 shadow-[var(--shadow)] sm:-mx-6 sm:px-6`):**
  - **Left status cluster:**
    - Summary text (`font-mono text-xs font-semibold tabular-nums text-[color:var(--ink)]`): `Đã chọn: {summary.totalQuestions} câu · {formatPoints(summary.totalPoints)} điểm`
    - Readiness `<Pill tone={validation.ok ? "ok" : "warn"}>`:
      - `validation.ok` → `"Sẵn sàng xuất bản"`
      - Otherwise concise blocker (`!titleValid` → `"Thiếu tên đề thi"`, `!tokenValid` → `"Mã đề chưa hợp lệ"`, `!hasQuestions` → `"Cần chọn ít nhất 1 câu"`, fallback → `"Kiểm tra lại thông tin đề"`)
    - Single inline save result (`role="status"` when saved for current token, `role="alert"` when save fails).
  - **Right action cluster (exclusive publish controls):**
    - `Tải JSON` (`Button variant="secondary" size="sm"`, `disabled={!validation.ok}`)
    - `Lưu vào public/tests/` (`Button variant="primary" size="sm"`, `disabled={!validation.ok || saveStatus.state === "saving"}`)
    - `Mở xem trước` (`<a href={`#${buildTestHashPath(saveStatus.token)}`}>`, rendered once `savedForCurrentToken` is true, styled as a crisp accented link button with `<ExternalLink size={14} aria-hidden="true" />`)

### 3. Production Bundle Isolation Invariant

- `TeacherBuilder.tsx`, `TestMetadataForm.tsx`, `QuestionPicker.tsx`, and `BankQuestionCard.tsx` must NEVER be imported outside `App.tsx`'s `import.meta.env.DEV ? lazy(() => import("@/pages/TeacherBuilder")) : null` guard (and colocated `*.test.tsx` files).
- Running `npm run build` must produce `workspace/dist/assets/*.js` with zero occurrences of `TeacherBuilder`, `/__dev/save-test`, or `exercise/` question bank payloads.

## Code Style

```tsx
// Zen BankQuestionCard using semantic accent & ok tokens
<article
  className={cn(
    "rounded-xl border p-3.5 transition-colors",
    isSelected
      ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
      : "border-[color:var(--border)] bg-[color:var(--card)] hover:border-[color:var(--accent-border)]"
  )}
>
  ...
</article>
```

## Testing Strategy

- **TDD order:** Write `TestMetadataForm.test.tsx`, `BankQuestionCard.test.tsx`, `QuestionPicker.test.tsx`, and `TeacherBuilder.test.tsx` alongside implementation slices.
- **Verification checks:**
  - All 4 new test files pass under `vitest run` (`jsdom`).
  - Existing `teacherBuilder.test.ts`, `teacherBank.test.ts`, `saveTestMiddleware.test.ts` pass.
  - `npm run check`, `npm run lint`, and `npm run build` succeed cleanly.
  - Production `workspace/dist/assets/` bundle audit confirms zero `TeacherBuilder` / `exercise/` leakage.

## Boundaries

- **Always:**
  - Use `ui-foundation` CSS custom properties (`--card`, `--subtle`, `--border`, `--accent*`, `--ok*`, `--bad*`, `--warn*`, `--focus-ring`).
  - Keep `TeacherBuilder` strictly dev-only (`import.meta.env.DEV` in `App.tsx`).
  - Maintain accessible form labels, `aria-invalid`, `aria-pressed`, `aria-expanded`, and keyboard focus rings (`--focus-ring`).
- **Ask first:**
  - Modifying `saveTestMiddleware.ts`, `teacherBuilder.ts`, `teacherBank.ts`, or `TestDefinition` schema.
- **Never:**
  - Import `TeacherBuilder` or `exercise/**/*.json` in any production-reachable module.
  - Expose `workspace/public/tests/` directory listings.

## Success Criteria

1. `TeacherBuilder`, `TestMetadataForm`, `QuestionPicker`, and `BankQuestionCard` use Zen solid surfaces, `Be Vietnam Pro` typography, and semantic tokens with clean dark-mode `<select>` and input contrast.
2. Sticky bottom publish dock shows live selected count, total points, readiness pill, `Tải JSON`, `Lưu vào public/tests/`, and `Mở xem trước` once saved.
3. All unit tests, `tsc -b --noEmit`, `eslint .`, and `vite build` pass, and `workspace/dist/assets/` contains zero teacher/bank leakage.

## Out of Scope (Deferred)

- Student exam Zen CBT UI → `spec/SPEC-exam-zen-ui.md`.
- Scorecard analytics & ring → `spec/SPEC-scorecard-ui.md`.

## Open Questions

None.
