# Spec: `ui-foundation` — V1

Status: implemented
Module id: `ui-foundation` (see `spec/capability-map.md`)
Depends on: —

## Objective

Establish the **Zen CBT Focus** visual design system, **Be Vietnam Pro** typography baseline, shared UI primitives, and distraction-free `AppShell` focus-mode contract that all V3 UI modules (`exam-zen-ui`, `scorecard-ui`, `teacher-studio-ui`) build upon:

- **Zero Vietnamese font breaks anywhere:** Replace `Fraunces` and `IBM Plex Sans` globally with **Be Vietnam Pro** (`400;500;600;700`, native Vietnamese diacritics) and remove every legacy `font-[Fraunces]` class across the codebase so headings, body text, buttons, and rich academic content render uniformly with no serif fallback mismatch.
- **High-contrast Zen CBT surfaces:** Replace translucent glassmorphism (`rgba(..., 0.62)` + `backdrop-blur`) and colored radial mesh gradients on `body` with crisp, solid neutral surfaces in both Light and Dark modes—maximizing reading clarity for KaTeX math, chemistry (`mhchem`), tables, SVG, and Mermaid diagrams.
- **WCAG AA semantic color tokens:** Introduce dedicated status tokens (`--ok`, `--bad`, `--warn` with `-solid`, `-fg`, `-soft`, and `-border` variants plus `--focus-ring`) alongside backward-compatible core tokens (`--paper`, `--ink`, `--muted`, `--card`, `--border`, `--shadow`, `--accent`, `--accent-2`) so every existing screen continues to work cleanly while downstream V3 modules adopt semantic visual states.
- **Upgraded shared UI primitives:** Refine `Button`, `Card`, and `Pill`, and add a lightweight reusable `ProgressBar` component.
- **Decoupled `AppShell` focus mode:** Allow an active exam route (`exam-zen-ui`) to collapse the outer `AppShell` header and outer page padding via a lightweight React Context hook (`useShellFocusMode`) without coupling `AppShell` to `useExamStore` or breaking initial-route code splitting.

## Tech Stack

- React 18, TypeScript 5.8 (`strict: true`), Vite 6.3 (`base: "./"`), Tailwind CSS 3.4 (`darkMode: "class"`, `cn()` via `clsx` + `tailwind-merge`)
- Lucide React (`lucide-react`) for icons
- Google Fonts: `Be Vietnam Pro` (`wght@400;500;600;700&display=swap`) in `workspace/index.html`
- System tabular monospace (`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` + `tabular-nums`) for timers, scores, and tokens
- **No new npm dependencies**

## Commands

Run all commands from `workspace/`:
- Dev server: `npm run dev`
- Type check: `npm run check` (`tsc -b --noEmit`)
- Unit tests: `npm run test` (`vitest run`)
- Lint: `npm run lint` (`eslint .`)
- Production build: `npm run build` (`tsc -b && vite build`)

## Project Structure

Files owned or modified by `ui-foundation`:

```text
workspace/
├── index.html                                    → Load Be Vietnam Pro (400/500/600/700); remove Fraunces & IBM Plex Sans
├── tailwind.config.js                            → Configure theme.extend.fontFamily.sans to prioritize "Be Vietnam Pro"
└── src/
    ├── index.css                                 → Zen CBT Light & Dark CSS variables, solid body canvas, Be Vietnam Pro root font, updated .rich-content & @media print rules
    ├── hooks/
    │   └── useShellFocusMode.ts                  → Lightweight ShellFocusContext & useShellFocusMode(active) hook (separate module to satisfy react-refresh lint)
    ├── components/
    │   ├── AppShell.tsx                          → Zen header chrome consuming ShellFocusContext
    │   ├── AppShell.test.tsx                     → Unit tests for standard layout, theme toggle, dev link gating, and focus-mode header collapse/reset
    │   └── ui/
    │       ├── Button.tsx                        → Zen variants ("primary" | "secondary" | "ghost" | "danger") & size ("sm" | "md")
    │       ├── Card.tsx                          → Solid Zen surface card (no backdrop-blur)
    │       ├── Pill.tsx                          → Neutral & semantic tones ("neutral" | "accent" | "ok" | "bad" | "warn")
    │       ├── ProgressBar.tsx                   → Thin accessible linear progress bar primitive
    │       └── ProgressBar.test.tsx              → Unit tests for ARIA attributes, clamping, and tone rendering
    └── (font-cleanup sweep across existing pages/components — removing all legacy `font-[Fraunces]` classes only, without changing their layout logic yet):
        ├── pages/AccessGate.tsx
        ├── pages/TestRunner.tsx
        ├── pages/TeacherBuilder.tsx
        ├── components/exam/ExamIntro.tsx
        ├── components/exam/ExamScorecard.tsx
        ├── components/exam/SubmitConfirmDialog.tsx
        ├── components/teacher/QuestionPicker.tsx
        └── components/teacher/TestMetadataForm.tsx
```

Documentation kept in sync when implemented:
- `.agents/AGENTS.md` (update CSS custom property list in Code Conventions)

## Public Interface Contract

This is the boundary contract consumed by `exam-zen-ui`, `scorecard-ui`, and `teacher-studio-ui`.

### 1. CSS Custom Properties (`workspace/src/index.css`)

#### Light Mode (`:root`)

| Token | Value | Purpose |
|---|---|---|
| `--paper` | `#f8f8f9` | Page canvas background (solid, no radial gradient mesh) |
| `--card` | `#ffffff` | Primary elevated container surface (solid, no blur) |
| `--subtle` | `#f1f2f4` | Secondary inset surface, pills, keycaps, hover fills |
| `--ink` | `#111113` | Primary high-contrast foreground text |
| `--muted` | `#52525b` | Secondary labels & helper text (≥ 7:1 on `--card`) |
| `--border` | `#e4e4e7` | Crisp 1px structural divider & card outline |
| `--shadow` | `0 1px 2px rgba(17, 17, 19, 0.05), 0 1px 3px rgba(17, 17, 19, 0.04)` | Subtle hairline elevation |
| `--accent` | `#18181b` | Zen primary CTA & active highlight |
| `--accent-fg` | `#ffffff` | Foreground on `--accent` |
| `--accent-soft` | `#f4f4f5` | Soft neutral-accent wash for selected options |
| `--accent-border` | `#71717a` | Crisp border for selected options |
| `--focus-ring` | `#2563eb` | High-visibility keyboard `:focus-visible` ring |
| `--accent-2` | `#be123c` | Legacy alias for danger/error foregrounds (maps to `--bad`) |
| `--ok` / `--ok-solid` / `--ok-fg` / `--ok-soft` / `--ok-border` | `#047857` / `#059669` / `#ffffff` / `#ecfdf5` / `#6ee7b7` | Semantic success / *Đúng* / complete states |
| `--bad` / `--bad-solid` / `--bad-fg` / `--bad-soft` / `--bad-border` | `#be123c` / `#dc2626` / `#ffffff` / `#fff1f2` / `#fda4af` | Semantic error / *Sai* / wrong / low-time states |
| `--warn` / `--warn-solid` / `--warn-fg` / `--warn-soft` / `--warn-border` | `#b45309` / `#d97706` / `#ffffff` / `#fffbeb` / `#fcd34d` | Semantic flagged / partial MOET progress states |

#### Dark Mode (`.dark:root`)

| Token | Value | Purpose |
|---|---|---|
| `--paper` | `#09090b` | Page canvas background |
| `--card` | `#131316` | Primary elevated surface |
| `--subtle` | `#1d1d22` | Secondary inset surface |
| `--ink` | `#fafafa` | Primary text |
| `--muted` | `#a1a1aa` | Secondary text (≥ 7:1 on `--card`) |
| `--border` | `#27272a` | Structural divider & card outline |
| `--shadow` | `0 4px 20px rgba(0, 0, 0, 0.45)` | Dark elevation |
| `--accent` | `#fafafa` | Zen primary CTA & active highlight |
| `--accent-fg` | `#09090b` | Foreground on `--accent` |
| `--accent-soft` | `rgba(250, 250, 250, 0.09)` | Soft selected option wash |
| `--accent-border` | `#71717a` | Crisp border for selected options |
| `--focus-ring` | `#60a5fa` | Accessible keyboard `:focus-visible` ring |
| `--accent-2` | `#fb7185` | Legacy danger/error alias (maps to `--bad`) |
| `--ok` / `--ok-solid` / `--ok-fg` / `--ok-soft` / `--ok-border` | `#34d399` / `#059669` / `#ffffff` / `rgba(16, 185, 129, 0.14)` / `rgba(52, 211, 153, 0.45)` | Semantic success / *Đúng* / complete |
| `--bad` / `--bad-solid` / `--bad-fg` / `--bad-soft` / `--bad-border` | `#fb7185` / `#e11d48` / `#ffffff` / `rgba(244, 63, 94, 0.14)` / `rgba(251, 113, 133, 0.45)` | Semantic error / *Sai* / wrong |
| `--warn` / `--warn-solid` / `--warn-fg` / `--warn-soft` / `--warn-border` | `#fbbf24` / `#d97706` / `#ffffff` / `rgba(245, 158, 11, 0.14)` / `rgba(251, 191, 36, 0.45)` | Semantic flagged / partial |

*Contrast invariant:* Tinted badges use `--{status}` text on `--{status}-soft` background; solid filled buttons (e.g., active *Đúng* / *Sai*) use `--{status}-fg` text on `--{status}-solid` background, guaranteeing ≥ 4.5:1 contrast in both Light and Dark modes.

### 2. Shared UI Primitives

```tsx
// workspace/src/components/ui/Button.tsx
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};
export default function Button(props: ButtonProps): JSX.Element;

// workspace/src/components/ui/Card.tsx
export default function Card(props: HTMLAttributes<HTMLDivElement>): JSX.Element;

// workspace/src/components/ui/Pill.tsx
export type PillTone = "neutral" | "accent" | "ok" | "bad" | "warn";

export type PillProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: PillTone;
};
export default function Pill(props: PillProps): JSX.Element;

// workspace/src/components/ui/ProgressBar.tsx
export type ProgressBarTone = "ok" | "accent" | "warn" | "bad";

export type ProgressBarProps = {
  value: number;
  max: number;
  tone?: ProgressBarTone;
  label?: string;
  className?: string;
};
export default function ProgressBar(props: ProgressBarProps): JSX.Element;
```

### 3. `AppShell` Focus-Mode Contract (`workspace/src/components/AppShell.tsx` & `workspace/src/hooks/useShellFocusMode.ts`)

```tsx
// workspace/src/components/AppShell.tsx
export default function AppShell({ children }: { children: ReactNode }): JSX.Element;

// workspace/src/hooks/useShellFocusMode.ts
export function useShellFocusMode(active: boolean): void;
```

- When `focusMode === false` (default): `AppShell` renders the clean Zen top header (`border-b border-[color:var(--border)] bg-[color:var(--card)]`), brand title in `Be Vietnam Pro`, dev-only `Soạn đề (GV)` link, theme toggle button, and centered `<main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">`.
- When `focusMode === true`: `AppShell` hides the outer `<header>` and renders `<main className="min-h-screen w-full min-w-0">{children}</main>` so the active exam screen controls its own full-bleed sticky top bar, progress bar, and sticky bottom navigation dock.
- `AppShell` **must NOT** import `useExamStore` or any route-specific module (preserving initial `#/` chunk isolation per `ADR-008`).

## Code Style

```tsx
// Example: semantic Pill & solid Zen Button using CSS custom properties + cn()
import { cn } from "@/lib/utils";

export default function Pill({
  className,
  tone = "neutral",
  ...props
}: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tone === "neutral" &&
          "border-[color:var(--border)] bg-[color:var(--subtle)] text-[color:var(--ink)]",
        tone === "ok" &&
          "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] text-[color:var(--ok)]",
        className
      )}
      {...props}
    />
  );
}
```

Key conventions:
- Strict TypeScript (`strict: true`), functional components with hooks, `cn()` for conditional classes.
- Never use arbitrary `font-[Fraunces]` or hardcoded light/dark palette hexes inside components—always reference semantic CSS custom properties (`var(--card)`, `var(--border)`, `var(--ok)`, etc.).
- Use `tabular-nums` (`font-mono tabular-nums`) on numeric counters, timers, and scores.
- Preserve `@media print` readability (white paper background, dark ink, full light-mode semantic token reset for `.dark:root`, `.no-print` hiding chrome, visible rich-content tables/equations).
- Keep `katex/dist/katex.min.css` imported inside `workspace/src/components/rich/RichContent.tsx` rather than global `index.css` so initial `#/` entry CSS excludes KaTeX styles until a lazy rich-content route loads.

## Testing Strategy

- **Framework:** Vitest 4 + `jsdom` (`// @vitest-environment jsdom`), colocated next to components.
- **New unit tests required:**
  - `workspace/src/components/AppShell.test.tsx` — verifies normal header rendering, theme toggle behavior, focus mode hiding the outer `<header>` when a child calls `useShellFocusMode(true)`, automatic restoration when switching back to `false` or unmounting, and safe no-op when `useShellFocusMode` runs outside `AppShell`.
  - `workspace/src/components/ui/ProgressBar.test.tsx` — verifies `role="progressbar"`, `aria-valuenow`/`aria-valuemax`, clamping (`< 0`, `> max`, `max <= 0`), and tone classes.
- **Regression verification:** All existing Vitest tests (including `TestRunner.test.tsx`, `RichContent.test.tsx`, `useTheme.test.ts`), `npm run check`, `npm run lint`, and `npm run build` must pass cleanly.
- **Zero-font-break check:** Repo-wide grep confirms zero occurrences of `Fraunces` or `IBM Plex` remain in `workspace/index.html` or `workspace/src/`.

## Boundaries

- **Always:**
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` from `workspace/`.
  - Keep `AppShell` free of `useExamStore` / `TestRunner` / `TeacherBuilder` imports to maintain code-splitting boundaries (`ADR-008`).
  - Maintain ≥ 4.5:1 WCAG AA contrast in both Light and Dark modes.
  - Keep `@media print` and `.rich-content` KaTeX/GFM/SVG/Mermaid styling clean and intact.
- **Ask first:**
  - Adding any new npm packages or external font families beyond `Be Vietnam Pro`.
  - Removing or renaming any existing CSS custom properties (`--paper`, `--ink`, `--muted`, `--card`, `--border`, `--accent`, `--accent-2`) before downstream modules migrate.
- **Never:**
  - Change student exam logic, `TestDefinition` / `Question` schemas, `localStorage` keys, or MOET 2025 grading in this module.
  - Bundle `exercise/**/*.json` or `TeacherBuilder` into production builds.
  - Modify page-level exam/scorecard/teacher layouts beyond removing legacy `font-[Fraunces]` classes (layout revamps belong in `exam-zen-ui`, `scorecard-ui`, and `teacher-studio-ui`).

## Success Criteria

1. `workspace/index.html` loads `Be Vietnam Pro` (`400;500;600;700`) and contains zero references to `Fraunces` or `IBM Plex Sans`.
2. Zero occurrences of `Fraunces` or `IBM Plex` exist anywhere under `workspace/src/`.
3. `workspace/src/index.css` defines the complete Zen CBT Light & Dark token set (solid `--paper` & `--card`, zero radial gradient mesh on `body`, full semantic `--ok`/`--bad`/`--warn`/`--focus-ring` tokens, and clean `.rich-content` + `@media print` rules).
4. `Button`, `Card`, `Pill`, and `ProgressBar` implement the documented contracts above with accessible focus rings (`--focus-ring`) and disabled states.
5. `AppShell` renders the crisp Zen header by default and collapses outer header/chrome cleanly whenever a descendant activates `useShellFocusMode(true)`, restoring automatically on deactivation or unmount.
6. All unit tests (`npm run test`), type checks (`npm run check`), linter (`npm run lint`), and production build (`npm run build`) pass with zero warnings/errors and unchanged bundle isolation.

## Out of Scope (Deferred)

- Active exam sticky top bar, single-column focus layout, semantic *Đúng / Sai* toggles, and on-demand `QuestionPalette` drawer → covered by `spec/SPEC-exam-zen-ui.md`.
- Circular score ring and topic accuracy breakdown bars on scorecard → covered by `spec/SPEC-scorecard-ui.md`.
- Teacher Builder sticky publish dock and bank card revamp → covered by `spec/SPEC-teacher-studio-ui.md`.
- Self-hosted `@fontsource/be-vietnam-pro` font bundling for offline/intranet deployments → deferred to V4 (can be added later without changing CSS font-family rules).

## Open Questions

None (approved defaults: load `Be Vietnam Pro` via Google Fonts `<link>` in `workspace/index.html`, and keep `:focus-visible` rings cobalt blue `#2563eb` / `#60a5fa`).
