# ADR-009: Zen CBT UI System, Be Vietnam Pro Typography, and Decoupled Shell Focus Mode

## Status
Accepted

## Date
2026-12-26

## Context
After shipping V1 and V2 (`rich-content`, `test-package-v2`, `exam-runner-v2`, `teacher-builder-v2`), four UI and ergonomics constraints surfaced across desktop and mobile exam sessions:

1. **Typography breaks on Vietnamese diacritics:** The app paired `Fraunces` (serif display) with `IBM Plex Sans` (body), which produced uneven stacked Vietnamese diacritic metrics and risked fallback mismatches across headings, options, and scores.
2. **Low-contrast chrome and monochrome ambiguity:** Translucent glass cards (`backdrop-blur`) over colored radial mesh gradients reduced contrast for KaTeX math, `mhchem` formulas, and GFM tables. Primary actions, selected MCQ options, completed palette tiles, and *both* `Đúng` and `Sai` buttons shared the same inverted monochrome `--ink` fill, slowing visual scanning under timed conditions.
3. **Distracting exam chrome and mobile friction:** During active exam taking (`phase === "taking"`), the outer `AppShell` header, exam bar, stacked metadata pills, and permanent right-hand `QuestionPalette` competed with the active question stem—and pushed the question list off-screen below the question on mobile viewports.
4. **Code-splitting constraint (`ADR-008`):** Collapsing the outer `AppShell` header during active exam taking could not import `useExamStore` into `AppShell.tsx` without pulling exam state back into the initial `#/` entry chunk.

## Decision
Implement the V3 **Zen CBT Focus** UI revamp across four modular capabilities (`ui-foundation`, `exam-zen-ui`, `scorecard-ui`, `teacher-studio-ui` in `spec/capability-map.md`):

1. **Global `Be Vietnam Pro` typography and solid Zen CBT semantic tokens (`ui-foundation`):**
   - Load `Be Vietnam Pro` (`400;500;600;700`) via Google Fonts in `workspace/index.html`, remove `Fraunces` and `IBM Plex Sans` everywhere in `workspace/`, and use system `ui-monospace` with `tabular-nums` for timers, counters, and scores.
   - Replace radial mesh gradients and translucent glassmorphism in `workspace/src/index.css` with solid high-contrast surfaces (`--paper`, `--card`, `--subtle`) and WCAG AA semantic status pairs (`--ok`/`--ok-solid`/`--ok-soft`, `--bad`/`--bad-solid`/`--bad-soft`, `--warn`/`--warn-solid`/`--warn-soft`, `--focus-ring`) in both Light and Dark modes.
   - Upgrade shared UI primitives (`Button`, `Card`, `Pill`) and add an accessible `ProgressBar` primitive (`workspace/src/components/ui/ProgressBar.tsx`).
2. **Decoupled `AppShell` focus mode via React Context (`workspace/src/hooks/useShellFocusMode.ts`):**
   - Place `ShellFocusContext` and `useShellFocusMode(active: boolean)` in `workspace/src/hooks/useShellFocusMode.ts` (avoiding `react-refresh/only-export-components` lint violations in `AppShell.tsx` and keeping zero imports from `useExamStore` or `TestRunner`).
   - Keep `<main>{children}</main>` mounted in a stable tree position across `focusMode` toggles so route children never remount when entering or leaving exam focus mode; clean up `focusMode` to `false` automatically on deactivation or unmount.
3. **Distraction-free Zen CBT exam flow & on-demand palette drawer (`exam-zen-ui`):**
   - Replace `ExamIntro` pill walls with a responsive 2×2 / 4-column stat grid.
   - During `phase === "taking"`, activate `useShellFocusMode(true)` so `TestRunner` owns a single unified sticky top bar + edge-to-edge live `ProgressBar`, centers reading in `max-w-3xl`, distinguishes `Đúng` (`--ok-solid` + check icon) from `Sai` (`--bad-solid` + X icon), displays desktop shortcut keycaps (`1`–`9`), and opens `QuestionPalette` on demand from a sticky bottom navigation dock as an accessible `role="dialog"` bottom-sheet drawer (with `Escape`/backdrop close, focus trap, and focus return).
4. **Pure client-side scorecard diagnostics and dark-mode print reset (`scorecard-ui`):**
   - Derive performance badges, SVG score ring metrics (`ScoreRing.tsx`), and topic/subject accuracy breakdown bars (`workspace/src/utils/scorecardAnalytics.ts`, grouping by `subject` when multiple subjects exist or `category` otherwise) strictly from existing `ExamResult` items with zero JSON schema or `localStorage` changes.
   - Reset CSS custom properties inside `@media print` in `workspace/src/index.css` so dark-mode users print clean dark-on-white scorecards.
5. **Dev-only Teacher Studio with sticky publish dock (`teacher-studio-ui`):**
   - Upgrade `TeacherBuilder`, `TestMetadataForm`, `QuestionPicker`, and `BankQuestionCard` to solid Zen surfaces and add a persistent sticky bottom publish dock (selected count, `tabular-nums` total points, readiness pill, save feedback, `Tải JSON`, `Lưu vào public/tests/`, `Mở xem trước`) while preserving `import.meta.env.DEV` bundle isolation (`ADR-002`).

## Alternatives Considered

### Read `useExamStore` directly inside `AppShell.tsx`
- **Pros:** One fewer hook/context file.
- **Cons:** Couples the root layout shell to exam state and pulls `useExamStore` into the eager `#/` entry bundle, violating `ADR-008`.
- **Rejected:** A 20-line React Context hook preserves strict route code splitting (`examStoreInEntry = 0`).

### Keep `QuestionPalette` as a permanently visible desktop right sidebar
- **Pros:** Question numbers remain visible without clicking.
- **Cons:** Compresses horizontal width for LaTeX equations, GFM tables, and 4-statement MOET `true_false` rows, and diverges between desktop and mobile interaction models.
- **Rejected:** An accessible on-demand drawer toggled from the sticky bottom dock gives identical ergonomics on desktop and mobile while keeping the reading column uncluttered.

### Persist topic breakdown aggregates inside `ExamResult` / `TestDefinition`
- **Pros:** Precomputed breakdown fields in storage.
- **Cons:** Forces a breaking or version-3 storage/schema migration for data already derivable in $O(N)$ from `result.items`.
- **Rejected:** Computing breakdowns in pure `scorecardAnalytics.ts` preserves 100% V1/V2 schema and `azota-exam-v2` storage compatibility (`ADR-006`, `ADR-007`).

### Self-host `@fontsource/be-vietnam-pro` in the npm bundle
- **Pros:** Works fully offline without Google Fonts network requests.
- **Cons:** Adds an npm dependency and dozens of font weight/subset assets to the static deploy.
- **Rejected (deferred):** Loading `Be Vietnam Pro` via Google Fonts `<link>` adds zero dependencies and matches the project's existing font strategy, with clean system sans fallback if offline.

## Consequences
- **Verified typography & contrast:** `Be Vietnam Pro` is active across `workspace/index.html`, `src/`, and `dist/index.html` with **0** remaining references to `Fraunces` or `IBM Plex`; WCAG AA contrast and dark-mode print readability hold across Light and Dark themes.
- **Measured `#/` initial CSS & JS budget:** Production build (`workspace/dist/assets/`) keeps `#/` initial JS at `~49.9 kB` raw (`~16.5 kB` gzip) plus `react-vendor` (`142.92 kB` raw / `45.77 kB` gzip), cuts `#/` initial render-blocking CSS to `29.22 kB` raw (`6.38 kB` gzip) by splitting `katex/dist/katex.min.css` into lazy `katex-vendor` CSS (`29.85 kB` raw / `8.07 kB` gzip), keeps `TestRunner` lazy-split and `mermaid` isolated in lazy chunks, and has **0** leaks of `TeacherBuilder`, `teacherBank`, `save-test`, or `exercise/`.
- **Expanded automated & browser coverage:** Full suite reaches **32 test files / 227 tests** passing (`0` TypeScript errors, `0` ESLint warnings/errors), backed by headless Chromium verification across `desktop (1440×900)` and `mobile (390×844)` in both Light and Dark themes with `0` console/page/HTTP errors.
- **Trade-off:** `Be Vietnam Pro` relies on Google Fonts at runtime (falling back to system sans-serif when offline), and students on desktop click once (or use `←`/`→` shortcuts) to open the on-demand Question Palette drawer.
