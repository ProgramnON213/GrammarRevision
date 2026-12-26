# Spec Delta: `scorecard-ui` — V3

Status: implemented
Module id: `scorecard-ui` (see `spec/capability-map.md`)
Depends on: `ui-foundation`
Supersedes layout/styling of: `ExamScorecard` and `ScorecardReviewItem` sections in `spec/SPEC-exam-runner.md` and `spec/SPEC-exam-runner-v2.md`

## Objective

Revamp the post-submission `ExamScorecard` and `ScorecardReviewItem` experience with visual diagnostics built purely from existing `ExamResult` data—with **zero JSON schema or grading changes** and **100% backward-compatible component props**:

- **SVG Circular Score Ring (`ScoreRing`):** Visualize `scoreOutOf10` cleanly using semantic stroke colors (`--ok-solid`, `--accent`, `--warn-solid`, `--bad-solid`) paired with raw points (`earnedPoints / totalPoints`), correct/partial counts, and a Vietnamese performance tier badge (`Xuất sắc` / `Giỏi` / `Khá` / `Trung bình` / `Cần cố gắng`).
- **Topic/Subject Accuracy Breakdown Bars (`scorecardAnalytics.ts`):** Pure utility auto-grouping `result.items` by `(subject, category)` to compute weighted accuracy percentages and render horizontal progress bars for immediate diagnostic feedback.
- **Semantic Review Filters & Color-Coded Review Cards:** Upgrade the review filter `tablist` and `ScorecardReviewItem` cards to Zen CBT semantic tokens (`--ok*`, `--warn*`, `--bad*`, `--subtle`, `--border`) with clear left status borders and accessible badges, while preserving `@media print` readability, `formatSummaryText(result)` clipboard copy, and `settings.showExplanations` gating.

## Tech Stack

- React 18, TypeScript 5.8 (`strict: true`), Tailwind CSS 3.4 + CSS custom properties from `spec/SPEC-ui-foundation.md`
- Lucide React icons, `<RichContent />`, `useCopyFeedback`
- Vitest 4 + `jsdom`
- **No new npm dependencies**

## Commands

Run all commands from `workspace/`:
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Focused tests: `npm run test -- scorecardAnalytics ExamScorecard ScorecardReviewItem`
- Lint: `npm run lint` (`eslint .`)
- Production build: `npm run build` (`tsc -b && vite build`)

## Project Structure

Files owned exclusively by `scorecard-ui` (strictly disjoint from `exam-zen-ui` and `teacher-studio-ui`):

```text
workspace/src/
├── utils/
│   ├── scorecardAnalytics.ts                → Pure diagnostic helpers (performance tier badge, topic/subject breakdown aggregation, SVG ring metrics)
│   └── scorecardAnalytics.test.ts           → Unit tests for score clamping, grading tiers, multi-subject grouping, and MOET partial weights
└── components/exam/
    ├── ScoreRing.tsx                        → Accessible SVG circular score ring (thang 10)
    ├── ExamScorecard.tsx                    → Revamped scorecard with ScoreRing, topic breakdown card, Zen action bar, and semantic filter tabs
    ├── ExamScorecard.test.tsx               → Unit tests for backward-compatible props, ring, topic bars, filter tabs, copy/print/retake, hidden explanations
    ├── ScorecardReviewItem.tsx              → Color-coded Zen review card with semantic status pills and per-statement Đúng/Sai feedback
    └── ScorecardReviewItem.test.tsx         → Unit tests for mcq, multi_select, true_false (partial/unanswered), and RichContent rendering
```

**Strictly untouched shared contracts:**
- `workspace/src/pages/TestRunner.tsx` (consumes `ExamScorecard` with unchanged props)
- `workspace/src/utils/examSession.ts` (`ExamResult`, `GradedQuestion`, `formatSummaryText`, `formatScoreOutOf10`, `formatPoints`)
- `workspace/src/types/test.ts` & `workspace/src/types/grammar.ts`

## Public Interface Contract

### 1. `ExamScorecard` Props (100% Backward-Compatible)

```tsx
// workspace/src/components/exam/ExamScorecard.tsx
export type ExamScorecardProps = {
  result: ExamResult;
  settings: TestSettings;
  onRetake: () => void;
};

export default function ExamScorecard(props: ExamScorecardProps): JSX.Element;
```

### 2. Pure Analytics Utility (`workspace/src/utils/scorecardAnalytics.ts`)

```ts
export type SemanticTone = "ok" | "accent" | "warn" | "bad";

export type PerformanceTier =
  | "excellent"
  | "good"
  | "average"
  | "below_average"
  | "needs_improvement";

export type PerformanceBadge = {
  tier: PerformanceTier;
  label: string;
  tone: SemanticTone;
};

export type TopicBreakdown = {
  key: string;
  label: string;
  subject?: string;
  category: string;
  questionCount: number;
  earnedPoints: number;
  maxPoints: number;
  accuracyPercent: number;
  tone: SemanticTone;
};

export type ScoreRingMetrics = {
  clampedScore: number;
  radius: number;
  circumference: number;
  dashOffset: number;
  tone: SemanticTone;
};

export function getPerformanceBadge(scoreOutOf10: number): PerformanceBadge;
export function formatClampedScoreOutOf10(scoreOutOf10: number): string;
export function computeTopicBreakdowns(
  items: readonly GradedQuestion[],
  testSubject?: string
): TopicBreakdown[];
export function getScoreRingMetrics(
  scoreOutOf10: number,
  radius?: number
): ScoreRingMetrics;
```

#### Behavioral Rules
- **Performance tiers (`scoreOutOf10` clamped to `[0, 10]`, `NaN` -> `0`):**
  - `>= 9.0`: `"Xuất sắc"` (`tone: "ok"`)
  - `>= 8.0`: `"Giỏi"` (`tone: "ok"`)
  - `>= 6.5`: `"Khá"` (`tone: "accent"`)
  - `>= 5.0`: `"Trung bình"` (`tone: "warn"`)
  - `< 5.0`: `"Cần cố gắng"` (`tone: "bad"`)
- **Topic grouping:**
  - Group by `(item.question.subject?.trim() || testSubject?.trim() || "") + "::" + item.question.category.trim()`.
  - When multiple distinct subjects exist across `items` or `subject` differs from a non-empty `testSubject`, guard `Boolean(subject)` before formatting `"${subject} · ${category}"` (fall back to `category` when `subject` is empty/undefined).
  - `accuracyPercent`: `maxPoints > 0 ? Math.min(100, Math.max(0, Math.round((earnedPoints / maxPoints) * 100))) : 0`.
  - Tone thresholds: `>= 80` → `"ok"`, `>= 60` → `"accent"`, `>= 40` → `"warn"`, `< 40` → `"bad"`.
  - Deterministic sort: `accuracyPercent` descending, then `maxPoints` descending, then `label.localeCompare(..., "vi")`.
- **Score Ring Metrics (`getScoreRingMetrics`):**
  - Guard `!Number.isFinite(scoreOutOf10)` (clamped to `0`) and `!Number.isFinite(radius) || radius <= 0` (returning `circumference: 0, dashOffset: 0`).
- **SVG Score Ring (`ScoreRing.tsx`) & Dark-Mode `@media print` Readability:**
  - `role="img"`, `aria-label={`Điểm ${formatScoreOutOf10(clampedScore)} trên 10`}`.
  - Maps `tone` to CSS vars: `ok` → `var(--ok-solid)`, `accent` → `var(--accent)`, `warn` → `var(--warn-solid)`, `bad` → `var(--bad-solid)`.
  - Center `<text>` uses `fill="currentColor"` with `text-[color:var(--ink)] print:text-[#141210]` (never `fill="var(--ink)"` alone), and `ExamScorecard` / `ScoreRing` / `ScorecardReviewItem` apply `print:` utility classes (`print:bg-white print:text-[#141210] print:border-zinc-300 print:shadow-none`, `print:stroke-[#18181b]` / `[&>div]:print:!bg-[#18181b]` for `accent` tone), paired with `@media print` `:root, .dark:root` token resets in `workspace/src/index.css` so printing from Dark Mode stays dark-on-white.
- **Timeout Pill Contract (`ExamScorecard.tsx`):**
  - When `result.submitReason === "timeout"`, render `<Pill tone="bad">` containing the exact text `"Tự động nộp khi hết giờ"` (required by `TestRunner.test.tsx`).

## Code Style

```tsx
// Semantic color-coded review card left accent + Pill badge
<Card
  className={cn(
    "border-l-4 p-5",
    item.status === "correct" && "border-l-[color:var(--ok-solid)]",
    item.status === "partial" && "border-l-[color:var(--warn-solid)]",
    (item.status === "incorrect" || item.status === "unanswered") &&
      "border-l-[color:var(--bad-solid)]"
  )}
>
  ...
</Card>
```

## Testing Strategy

- **TDD order:** Write `scorecardAnalytics.test.ts`, `ExamScorecard.test.tsx`, and `ScorecardReviewItem.test.tsx` alongside implementation slices.
- **Coverage requirements:**
  - `scorecardAnalytics.test.ts`: score clamping, all 5 performance tiers, single-subject vs. multi-subject category grouping, weighted MOET partial-score percentage calculation, 0-max-points guard, SVG circumference/dashoffset math.
  - `ExamScorecard.test.tsx`: renders SVG score ring, performance badge, raw points, topic breakdown bars, timeout pill, copy summary (`navigator.clipboard.writeText`), print (`window.print`), retake gating (`allowRetake`), filter tabs (`all`, `not_full`, `correct`), and hidden-explanation mode (`showExplanations: false`).
  - `ScorecardReviewItem.test.tsx`: renders `mcq`, `multi_select`, and `true_false` (including statement explanations and unanswered state) with semantic `--ok`/`--warn`/`--bad` indicators and `<RichContent />`.

## Boundaries

- **Always:**
  - Keep `ExamScorecardProps` (`{ result, settings, onRetake }`) 100% backward-compatible with `TestRunner.tsx`.
  - Keep `.no-print` on interactive buttons and filter tabs so `@media print` produces a clean, readable report.
  - Keep `sr-only` `aria-live="polite"` clipboard copy feedback intact.
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` in `workspace/`.
- **Ask first:**
  - Modifying `ExamResult` or `examSession.ts`.
- **Never:**
  - Hardcode light/dark Tailwind palette colors (`emerald-700`, `amber-700`, `bg-black/[0.03]`) — always use `ui-foundation` semantic tokens.
  - Edit `TestRunner.tsx` or teacher files inside this module.

## Success Criteria

1. `scorecardAnalytics.ts` accurately computes performance badges, topic/subject accuracy breakdowns, and SVG ring metrics from `ExamResult` with zero schema changes.
2. `ExamScorecard` renders the SVG score ring, performance badge, raw points, topic accuracy bars, and semantic review filter tabs while preserving copy-summary, `@media print`, and `allowRetake` / `showExplanations` behavior.
3. `ScorecardReviewItem` renders color-coded Zen review cards for `mcq`, `multi_select`, and `true_false` using semantic CSS tokens.
4. All unit tests, `tsc -b --noEmit`, `eslint .`, and `vite build` pass cleanly.

## Out of Scope (Deferred)

- Active exam focus mode and drawer → `spec/SPEC-exam-zen-ui.md`.
- Teacher Builder publish dock → `spec/SPEC-teacher-studio-ui.md`.

## Open Questions

None.
