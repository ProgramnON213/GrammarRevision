# Spec: `exam-runner` — V1

Status: approved
Module id: `exam-runner` (see `spec/capability-map.md`)
Depends on: `test-package` (`spec/SPEC-test-package.md`)

## Objective

Replace the legacy open Grammar Revision Workbook with an Azota-style, link-isolated student exam experience:

- Students visiting `#/` see only a distraction-free **Access Gate** to enter a test code or paste a test link — never a catalog of tests or question banks.
- Students opening `#/t/:token` fetch only `./tests/<token>.json` via `loadTestByToken()` and take a full exam: start screen → Azota-style exam screen with question navigator palette, flagging, optional countdown timer, and submit-all-at-once grading → scorecard & optional explanation review.
- Retire all legacy workbook pages, stores, and eager `import.meta.glob` imports so the production bundle (`workspace/dist/`) contains **zero** `exercise/*.json` data.

## Tech Stack

- React 18, TypeScript 5.8, Vite 6.4, native `hashchange` routing (`useHashRoute`), Zustand 5
- Tailwind CSS 3 (`--paper`, `--ink`, `--muted`, `--accent`, `--accent-2`, `--card`, `--border`, `--shadow`), Lucide React
- Vitest 4 for unit tests (pure grading, shuffling, timer, storage, and store state transitions)
- Zero new npm dependencies

## Commands

Run all commands from `workspace/`:
- Dev server: `npm run dev`
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Lint: `npm run lint` (`eslint .`)
- Production build: `npm run build` (`tsc -b && vite build`)

## Project Structure

Files added, modified, or retired by `exam-runner`:

```text
workspace/src/
├── App.tsx                             → Hash routes via useHashRoute: #/, #/t/:token, unknown -> #/
├── index.css                           → Existing theme tokens + minimal @media print rules for clean scorecard printing
├── components/
│   ├── AppShell.tsx                    → Revamped minimalist header (brand, theme toggle; no workbook sidebar)
│   ├── ui/                             → Reused unchanged (Button.tsx, Card.tsx, Pill.tsx)
│   └── exam/
│       ├── ExamIntro.tsx               → Pre-exam info card (title, rules, optional required student name, Start button)
│       ├── ExamTimer.tsx               → Isolated drift-free countdown timer derived from endsAt
│       ├── QuestionPalette.tsx         → Azota-style numbered grid (current, answered, flagged, unanswered states)
│       ├── SubmitConfirmDialog.tsx     → Accessible confirmation dialog warning about unanswered/flagged questions
│       └── ExamScorecard.tsx           → Post-submit scorecard, Print/Save PDF, Copy Summary, Retake, and Review tabs
├── hooks/
│   ├── useTheme.ts                     → Theme toggle with validated localStorage persistence
│   └── useCopyFeedback.ts              → Clipboard copy helper with fallback and transient copied state
├── pages/
│   ├── AccessGate.tsx                  → #/ student gate (enter test code or paste link -> navigates to #/t/:token)
│   └── TestRunner.tsx                  → #/t/:token orchestrator (loading, error, intro, taking, submitted phases)
├── stores/
│   ├── useExamStore.ts                 → Zustand state machine for active exam lifecycle
│   └── useExamStore.test.ts            → Unit tests for state transitions, timer timeout, retake lock, and persistence
└── utils/
    ├── examSession.ts                  → Pure grading, deterministic/seeded shuffling, timer formatting, summary text formatter
    ├── examSession.test.ts             → Unit tests for grading accuracy, score calculation, shuffling, and summary formatting
    ├── examStorage.ts                  → Defensive localStorage draft/result persistence keyed by azota-exam-v1:<token>
    ├── examStorage.test.ts             → Unit tests for save/load/corrupt-data recovery and expired-timer detection
    └── questionValidation.test.ts      → Migrated pure unit tests from legacy grammarBank.test.ts
```

### Retired Legacy Files (Removed in Final Cleanup Slice)

- `workspace/src/pages/`: `Home.tsx`, `Practice.tsx`, `Review.tsx`, `Progress.tsx`, `Settings.tsx`
- `workspace/src/components/`: `LibraryCatalog.tsx`, `FileDropZone.tsx`
- `workspace/src/stores/useGrammarStore.ts`
- `workspace/src/utils/`: `grammarBank.ts`, `grammarBank.test.ts` (replaced by `questionValidation.test.ts`), `progress.ts`
- `workspace/src/data/core-grammar.json` (and remove `dataDir` check from `questionBanks.test.ts`)

## Functional Specification

### 1. Routing & Access Gate (`#/` and `*`)

- `#/` renders `AccessGate`:
  - Single input field accepting a raw test code (e.g., `sample-past-simple`), hash route (`#/t/sample-past-simple`), or full URL (`https://.../GrammarRevision/#/t/sample-past-simple`).
  - Validates via `extractTokenFromInput()`. On valid token, navigates to `buildTestHashPath(token)`. On invalid input, shows inline error copy without navigating.
  - Displays zero lists, hints, or links to existing tests.
- Unknown routes (`*`) redirect cleanly to `#/` (`<Navigate to="/" replace />`).
- `#/teacher` is not implemented yet in this module (added in `teacher-builder` behind `import.meta.env.DEV`).

### 2. Test Loading & Error States (`#/t/:token`)

- On mount or `:token` param change, `TestRunner` calls `useExamStore.loadTest(token)` which fetches via `loadTestByToken(token)`.
- Loading state shows a clean loading card (no layout jump).
- Error states map cleanly to user-friendly messages:
  - `INVALID_TOKEN`: "This test link is invalid. Please check the URL with your teacher."
  - `NOT_FOUND`: "Test not found. Please verify the link or test code."
  - `NETWORK_ERROR`: "Couldn't load the test. Check your internet connection." (+ **Retry** button)
  - `INVALID_SCHEMA`: "This test file has a formatting error. Please contact your teacher."
  - Every error screen provides a **Back to test code entry** button (`#/`).

### 3. Exam Lifecycle & Persistence (`azota-exam-v1:<token>`)

- **Intro Phase (`phase === "intro"`):**
  - Shows test title, description (if present), question count, time limit (`Untimed` or `N minutes`), explanation policy (`Explanations shown after submit` / `Score only`), and retake policy (`Single attempt` / `Retakes allowed`).
  - When `test.settings.requireStudentName === true`, requires a non-empty trimmed student name (max 80 chars) before enabling **Start Test**.
  - When `test.settings.requireStudentName === false`, no name input blocks starting.
- **Draft Resume & Attempt Lock (on load):**
  - If `localStorage` holds a valid `in_progress` draft whose question IDs match the loaded test:
    - If `endsAt` exists and `Date.now() >= Date.parse(endsAt)`, auto-submits immediately (`reason: "timeout"`, `submittedAt = endsAt`) and opens the **Submitted** phase.
    - Otherwise resumes directly in the **Taking** phase with preserved question order, option orders, answers, flags, current index, and remaining time.
  - If `localStorage` holds a valid `submitted` record for this token, opens directly on the **Submitted** scorecard.
- **Taking Phase (`phase === "taking"`):**
  - Displays one question at a time alongside the Azota-style **Question Navigator Palette** (`1..N`):
    - Palette visually distinguishes **Current**, **Answered**, **Flagged**, and **Unanswered** states and allows jumping to any question in one click.
    - Selecting an option records the choice immediately in store + `localStorage` **without** revealing whether it is right or wrong.
    - Students can change their answer to any question before submitting and toggle **Flag for review** on any question.
    - Keyboard shortcuts (when focus is not inside a text input/dialog): `1`–`4` select option A–D, `ArrowLeft` / `ArrowRight` navigate previous/next, `f` toggles flag.
  - **Countdown Timer (when `settings.timeLimitMinutes !== null`):**
    - Computed from persisted `endsAt - Date.now()` (drift-free across tab backgrounding and page reloads).
    - Formatted as `MM:SS` (or `HH:MM:SS` if >= 60 min), highlighted in warning styling (`--accent-2`) when remaining time <= 60 seconds.
    - Reaching `0` automatically triggers `submitExam("timeout")`.
  - **Manual Submit:**
    - Clicking **Submit Test** opens `SubmitConfirmDialog` showing answered count, unanswered count, and flagged count. Confirming triggers `submitExam("manual")`.
- **Submitted Phase (`phase === "submitted"`):**
  - **Scorecard Header:** Student name (if collected), score on 10-point Azota scale (`scoreOutOf10`, e.g. `8.0 / 10`), raw count (`4 / 5`), elapsed duration, submission time, and submission reason badge (if auto-submitted on timeout).
  - **Actions:**
    - **Copy Summary:** Copies a concise plain-text scorecard (test title, student name, 10-point score, raw count, duration, timestamp) to clipboard with inline "Copied!" feedback.
    - **Print / Save PDF:** Calls `window.print()` with clean `@media print` styling (hides navigation buttons/chrome).
    - **Retake Test:** Rendered **only** when `test.settings.allowRetake === true`. Clears current draft/answers, increments `attemptCount`, and returns to `intro` (or starts fresh). When `allowRetake === false`, no retake button is shown and `retakeExam()` is a no-op.
  - **Answer & Explanation Review:**
    - When `test.settings.showExplanations === true`: shows filter tabs (`All`, `Incorrect`, `Correct`) and each question's chosen option, correct option, status badge, and explanation.
    - When `test.settings.showExplanations === false`: renders a clean notice ("Detailed answers and explanations are hidden for this test.") and does not reveal correct answers.

## Code Style

Pure grading & persistence modules separated from React UI, with selective Zustand selectors in components:

```tsx
const phase = useExamStore((s) => s.phase);
const currentIndex = useExamStore((s) => s.currentIndex);
const selectAnswer = useExamStore((s) => s.selectAnswer);
```

All custom styling uses `cn()` and the existing theme variables (`--paper`, `--ink`, `--muted`, `--accent`, `--accent-2`, `--card`, `--border`). TypeScript enforces `"strict": true` in `workspace/tsconfig.json`, and all `localStorage` records (both in-progress drafts and submitted results) and store actions (`selectAnswer`, `toggleFlag`) validate shapes, question IDs, and allowed options at runtime.

## Testing Strategy

- **Framework:** Vitest (`npm run test` from `workspace/`)
- **Unit tests:**
  - `examSession.test.ts`: grading (all correct, partial, unanswered treated as incorrect, 10-point + percentage rounding), option/question shuffling (preserves all items, respects `false` flags), timer formatting, and clipboard summary formatting.
  - `examStorage.test.ts`: round-trip draft & submitted persistence, token key isolation (`azota-exam-v1:<token>`), corrupt JSON / mismatched schema recovery, and stale question-ID draft invalidation.
  - `useExamStore.test.ts`: full lifecycle (`loadTest` -> `startExam` -> `selectAnswer` -> `toggleFlag` -> `submitExam`), timeout auto-submit on expired draft load, `allowRetake: false` lock, and `allowRetake: true` reset.
  - `questionValidation.test.ts`: preserves all 5 test cases from legacy `grammarBank.test.ts`.
- **Production bundle verification:**
  - Automated check (or build verification step) confirming `workspace/dist/assets/*.js` contains **zero** `exercise/*.json` question strings and no references to `core-grammar.json`.
- **Runtime browser verification:**
  - Verify `#/` Access Gate, `#/t/sample-past-simple` full exam flow (intro → taking → reload resume → submit → scorecard & review), and 404 handling for `#/t/does-not-exist` in a real browser.

## Boundaries

- **Always:**
  - Enforce hash-based routing (`useHashRoute` + `<a href="#/...">`) and relative asset fetch (`./tests/<token>.json`).
  - Keep `useExamStore` and exam utilities free of any `exercise/` or `import.meta.glob` imports.
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` from `workspace/`.
- **Ask first:**
  - Adding any new npm packages (e.g., modal libraries, PDF libraries) — V1 uses native `<dialog>`/accessible React modal and `window.print()`.
  - Changing `TestDefinition` / `LoadedTest` contracts from `spec/SPEC-test-package.md`.
- **Never:**
  - Display a list of available tests on `#/` or in any navigation menu.
  - Reveal whether an answer is right or wrong before `phase === "submitted"`.
  - Allow `retakeExam()` to bypass `settings.allowRetake === false`.

## Success Criteria

1. Visiting `#/` renders `AccessGate` with no public catalog; entering `sample-past-simple` or pasting `#/t/sample-past-simple` opens the sample test.
2. Visiting `#/t/sample-past-simple` runs the full Azota-style flow: intro (student name required) → taking (one question at a time, question palette, flagging, countdown timer, no instant feedback, draft survives page reload) → submit confirmation → scorecard (`X / 10`, `Y / 5`, Copy Summary, Print/PDF) + review tabs.
3. Visiting `#/t/invalid-missing-test` displays a clear `NOT_FOUND` screen with a link back to `#/`.
4. All legacy workbook files and `workspace/src/data/core-grammar.json` are removed; `workspace/dist/assets/*.js` contains zero `exercise/*.json` content.
5. `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`.

## Out of Scope (Deferred)

- **Dev-only Teacher Test Builder (`#/teacher`):** Implemented in Module 3 (`spec/SPEC-teacher-builder.md`).
- **Anti-cheat / tab-switch counter & fullscreen enforcement:** Deferred to V2.
- **Submission sink (Google Sheets / webhook / backend gradebook):** Deferred to V2.
- **All-questions-on-one-page scrolling mode:** Deferred to V2 unless requested during spec review below.

## Open Questions

None — resolved during review:
1. Scorecard displays the Azota **10-point score** (`8.0 / 10`) alongside the **raw count** (`4 / 5`).
2. Exam taking displays **1 question at a time** with `Previous / Next` controls and the Azota numbered navigator palette.
