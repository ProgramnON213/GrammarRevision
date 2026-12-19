# Spec Delta: `test-package-v2` (Multi-Type & Multi-Subject Question Contract)

Status: implemented
Module id: `test-package-v2` (see `spec/capability-map.md`)
Base spec: `spec/SPEC-test-package.md` *(V1 — implemented)*
Depends on: —

## Objective

Evolve the canonical `Question` and `TestDefinition` data contracts, validation rules, deterministic ID generation, and Vitest schema fixtures so the platform supports:

1. **Three auto-graded question types** via a strict discriminated union:
   - `mcq` — Single-choice multiple choice (100% backward-compatible with V1 questions that omit `"type"`).
   - `multi_select` — Multi-select multiple choice ("Chọn nhiều đáp án đúng").
   - `true_false` — Vietnamese `"Đúng Sai"` grouped-statement questions (typically 4 statements `a, b, c, d` per MOET 2025 THPT format, each with `text`, `correct: boolean`, and optional per-statement `explanation`).
2. **Multi-subject organization & per-question weighting:**
   - Optional `subject` metadata on both `Question` and `TestDefinition` / `LoadedTest`.
   - Optional positive `points` weight on `Question` (defaulting to `1` via helper when omitted, allowing e.g. `0.25` for MCQ vs. `1` for Đúng/Sai).
   - Nested `exercise/<subject>/*.json` question bank structure (while keeping flat `exercise/*.json` files supported).
3. **Zero breaking changes** to all 14 existing English grammar question banks and `workspace/public/tests/sample-past-simple.json`.

Both downstream V2 modules (`exam-runner-v2` and `teacher-builder-v2`) consume this updated boundary contract.

## Current Behavior

In V1 (`spec/SPEC-test-package.md`):
- `workspace/src/types/grammar.ts` defines a single flat `Question` type (`category`, `subcategory`, `question`, `options`, `correctAnswer`, `explanation`) with no `type`, `subject`, or `points`.
- `workspace/src/types/test.ts` restricts `TestDefinition.version` strictly to `1` and has no `subject` field.
- `workspace/src/utils/questionValidation.ts` validates only MCQ fields (`options`, `correctAnswer`) and hashes `category|subcategory|question` in `buildQuestionId()`.
- `workspace/src/utils/questionBanks.test.ts` scans only direct children (`fs.readdirSync`) of `exercise/` (does not recurse into `exercise/<subject>/`).
- All 14 existing banks live directly in `exercise/*.json`, and `workspace/public/tests/` contains only `sample-past-simple.json`.

## New Behavior

### 1. Public Interface Contract (`workspace/src/types/grammar.ts`)

```ts
export type QuestionType = "mcq" | "multi_select" | "true_false";

export type QuestionBase = {
  type: QuestionType;
  subject?: string;
  category: string;
  subcategory: string;
  question: string;
  explanation: string;
  points?: number;
};

export type McqQuestion = QuestionBase & {
  type: "mcq";
  options: string[];
  correctAnswer: string;
};

export type MultiSelectQuestion = QuestionBase & {
  type: "multi_select";
  options: string[];
  correctAnswers: string[];
};

export type TrueFalseStatement = {
  id: string;
  text: string;
  correct: boolean;
  explanation?: string;
};

export type TrueFalseQuestion = QuestionBase & {
  type: "true_false";
  statements: TrueFalseStatement[];
};

export type Question = McqQuestion | MultiSelectQuestion | TrueFalseQuestion;

export type QuestionId = string;

export type ParsedQuestion = {
  id: QuestionId;
  question: Question;
};

export type ParseIssue = {
  fileName: string;
  itemIndex: number;
  message: string;
  rawPreview?: string;
};
```

### 2. Test Package Contract (`workspace/src/types/test.ts`)

- `TestVersion = 1 | 2`
- `TestDefinition`:
  - `version: TestVersion` (`1` or `2` accepted; V1 files stay valid untouched)
  - `subject?: string` (optional trimmed subject label, max 80 chars)
  - All existing fields (`token`, `title`, `description?`, `createdAt?`, `settings?`, `questions`) preserved.
- `LoadedTest`:
  - `version: TestVersion`
  - `subject: string` (normalized to `""` when omitted)
  - All existing fields preserved.

### 3. Validation, Normalization & Deterministic IDs (`workspace/src/utils/questionValidation.ts`)

Exported constants and functions (extending V1 exports without breaking existing signatures):

1. `DEFAULT_QUESTION_POINTS = 1` and `MAX_QUESTION_POINTS = 100`
2. `getQuestionPoints(q: Question): number`
   - Returns `q.points ?? DEFAULT_QUESTION_POINTS`.
3. `inferSubjectFromPath(relativePath: string): string | undefined`
   - Infers a normalized Vietnamese subject display name from the top-level subfolder under `exercise/` (case-insensitive):
     - `english` → `"Tiếng Anh"`
     - `math` → `"Toán"`
     - `physics` → `"Vật lý"`
     - `chemistry` → `"Hóa học"`
     - `biology` → `"Sinh học"`
     - `informatics` / `cs` → `"Tin học"`
     - `literature` → `"Ngữ văn"`
     - `history` → `"Lịch sử"`
     - `geography` → `"Địa lý"`
     - Any other subfolder slug (e.g. `civics/unit1.json`) → title-cased folder name (`"Civics"`).
     - Root-level file with no subfolder (e.g. `pastSimple.json`) → `undefined`.
4. `buildQuestionId(q: Question): QuestionId`
   - **Backward compatibility for V1 MCQ:** When `q.type === "mcq"`, computes the exact V1 key:
     `q_${fnv1aBase36(`${normalize(q.category)}|${normalize(q.subcategory)}|${normalize(q.question)}`)}`
     so every existing V1 question keeps its exact deterministic ID.
   - For `"multi_select"` and `"true_false"`, prefixes with `${q.type}|`:
     `q_${fnv1aBase36(`${q.type}|${normalize(q.category)}|${normalize(q.subcategory)}|${normalize(q.question)}`)}`
     so questions of different types with the same stem never collide.
5. `validateQuestion(raw: unknown): string | null` and `normalizeQuestion(raw: unknown, options?: { defaultSubject?: string }): { ok: true; question: Question } | { ok: false; error: string }`
   - **Common fields:**
     - `type`: optional in raw JSON; if omitted (`undefined`), defaults to `"mcq"`. If present, must be `"mcq" | "multi_select" | "true_false"`.
     - `subject`: optional; if present, must be a non-empty string (<= 80 chars). If omitted and `options?.defaultSubject` is provided, populated from `defaultSubject`.
     - `category`, `subcategory`, `question`, `explanation`: required non-empty strings.
     - `points`: optional; if present, must be a finite number `> 0` and `<= 100`.
   - **Type `"mcq"`:**
     - `options`: array of `>= 2` unique non-empty strings (`new Set(options).size === options.length`).
     - `correctAnswer`: non-empty string present in `options`.
   - **Type `"multi_select"`:**
     - `options`: array of `>= 2` unique non-empty strings.
     - `correctAnswers`: array of `>= 1` unique non-empty strings, every element present in `options`.
   - **Type `"true_false"`:**
     - `statements`: non-empty array (`1..26` items; typically 4 items `a, b, c, d`).
     - Each statement must be a plain object with:
       - `id` (optional in raw JSON): if omitted, auto-assigned `"a"`, `"b"`, `"c"`, `"d"`, ... by index (`String.fromCharCode(97 + idx)`). If present, must be a non-empty trimmed string (`<= 16` chars). All statement `id`s within a question must be unique.
       - `text`: required non-empty string.
       - `correct`: required `boolean`.
       - `explanation` (optional): if present, must be a string (trimmed; omitted if empty).
6. `parseQuestionsText(fileName, text, options?: { defaultSubject?: string })` and `parseQuestionsValue(fileName, payload, initialIssues?, options?: { defaultSubject?: string })`
   - Keep existing 2- and 3-argument call signatures 100% compatible.
   - Return normalized `ParsedQuestion[]` (every `question` has explicit `type: "mcq" | "multi_select" | "true_false"` and normalized `statements[i].id` for `true_false`).

### 4. Test Package Parser (`workspace/src/utils/testPackage.ts`)

- `parseTestDefinition(fileName, raw, expectedToken?)`:
  - Accepts `raw.version === 1 || raw.version === 2` (rejects any other version).
  - Validates optional `raw.subject` (string, trimmed, `<= 80` chars; defaults to `""` on `LoadedTest`).
  - Delegates `raw.questions` validation/normalization to `parseQuestionsValue` (passing `{ defaultSubject: subject || undefined }`).
  - Preserves all existing token, title, description, createdAt, settings, and duplicate-question-ID checks.
- `workspace/dev/saveTestMiddleware.ts` automatically inherits V2 validation because it delegates directly to `parseTestDefinition()`.

### 5. Transitional Compilation Guard for V1 Call Sites

Because `Question` becomes a discriminated union (`McqQuestion | MultiSelectQuestion | TrueFalseQuestion`) before `exam-runner-v2` and `teacher-builder-v2` are implemented, `test-package-v2` adds minimal, non-breaking `q.type === "mcq"` type guards in existing V1 call sites (`examSession.ts`, `useExamStore.ts`, `TestRunner.tsx`, `ExamScorecard.tsx`, `QuestionPicker.tsx`) so `npm run check`, `npm run test`, `npm run lint`, and `npm run build` remain 100% green between modules (full multi-type UI and grading land in `exam-runner-v2` and `teacher-builder-v2`).

### 6. Multi-Subject Question Banks & Sample Test Fixture

- Move the 14 existing English grammar JSON files from `exercise/*.json` into `exercise/english/*.json` (unchanged contents, preserving V1 compatibility).
- Add two multi-subject sample banks under `exercise/`:
  - `exercise/math/ham-so-va-hinh-hoc.json` — Vietnamese Math questions covering `mcq` (with LaTeX + GFM variation table), `true_false` (4-statement MOET 2025 style, `points: 1`), `multi_select`, and inline SVG / Mermaid diagram.
  - `exercise/chemistry/hoa-hoc-co-ban.json` — Vietnamese Chemistry questions covering `mhchem` (`$\ce{...}$`), GFM table, `mcq`, and `true_false`.
- Add a published V2 sample test package `workspace/public/tests/sample-multi-subject.json` (`version: 2`, combining Math, Chemistry, and English across `mcq`, `multi_select`, and `true_false` with LaTeX, GFM table, SVG, and Mermaid).
- Update `workspace/src/utils/questionBanks.test.ts` to recursively discover `**/*.json` under `exercise/` (inferring `defaultSubject` via `inferSubjectFromPath`), validate every bank and every `workspace/public/tests/*.json` (both `sample-past-simple.json` and `sample-multi-subject.json`), and include `richContent.ts` & `mermaidRenderer.ts` in the Production Bundle Isolation check.

## Project Structure

Files added or modified by `test-package-v2`:

```text
exercise/
├── english/*.json                              → 14 existing English grammar banks (moved from exercise/*.json, contents unchanged)
├── math/ham-so-va-hinh-hoc.json                → New: sample Vietnamese Math bank (mcq, multi_select, true_false, LaTeX, GFM table, SVG/Mermaid)
└── chemistry/hoa-hoc-co-ban.json               → New: sample Vietnamese Chemistry bank (mhchem, GFM table, mcq, true_false)

workspace/
├── public/tests/
│   ├── sample-past-simple.json                 → Existing V1 fixture (untouched; verifies backward compatibility)
│   └── sample-multi-subject.json               → New V2 fixture (version: 2; mcq + multi_select + true_false + rich content)
└── src/
    ├── types/
    │   ├── grammar.ts                          → Discriminated union Question (McqQuestion | MultiSelectQuestion | TrueFalseQuestion)
    │   └── test.ts                             → TestVersion (1 | 2) and optional subject on TestDefinition / LoadedTest
    ├── utils/
    │   ├── questionValidation.ts               → Multi-type validation/normalization, getQuestionPoints, inferSubjectFromPath, backward-compatible buildQuestionId
    │   ├── questionValidation.test.ts          → Extended unit tests covering V1 MCQ fallback, multi_select, true_false, points, subject, statement auto-IDs
    │   ├── testPackage.ts                      → Accepts version 1 | 2 and optional subject
    │   ├── testPackage.test.ts                 → Extended unit tests covering V2 tests, subject, and mixed question types
    │   └── questionBanks.test.ts               → Recursive exercise/**/*.json validation + sample-multi-subject.json + bundle isolation check
    └── (minimal type-guard bridges in V1 examSession.ts, useExamStore.ts, TestRunner.tsx, ExamScorecard.tsx, QuestionPicker.tsx)
```

## Testing Strategy

Inherits `spec/SPEC-test-package.md` Testing Strategy, plus:
- **`questionValidation.test.ts`:**
  - V1 MCQ omitting `type`, `subject`, `points` normalizes cleanly to `type: "mcq"` with identical V1 `QuestionId`.
  - Valid & invalid `multi_select` (`options.length < 2`, duplicate options, empty `correctAnswers`, `correctAnswers` containing non-option or duplicate value).
  - Valid & invalid `true_false` (auto-assigned `a/b/c/d` IDs when omitted, custom statement IDs, duplicate statement IDs, non-boolean `correct`, empty `statements`, optional per-statement `explanation`).
  - `points` validation (omitted -> `getQuestionPoints() === 1`, valid decimal `0.25`, `1`, `2.5`; rejects `0`, `-1`, `NaN`, `Infinity`, `101`).
  - `inferSubjectFromPath()` mapping for known folders (`english`, `math`, `physics`, `chemistry`, `biology`, `informatics`), unknown custom folders, and root-level files.
  - `buildQuestionId()` collision resistance across different `type`s with identical stem, and exact ID preservation for V1 MCQs.
- **`testPackage.test.ts`:**
  - `parseTestDefinition` accepts both `version: 1` and `version: 2`, validates optional `subject`, rejects `version: 3`, and validates mixed `mcq` + `multi_select` + `true_false` tests.
- **`questionBanks.test.ts`:**
  - Recursively validates all 14 `exercise/english/*.json` files + new `exercise/math/` and `exercise/chemistry/` banks.
  - Validates both `sample-past-simple.json` (V1) and `sample-multi-subject.json` (V2).
  - Verifies `richContent.ts` and `mermaidRenderer.ts` do not reference `import.meta.glob` or `exercise/`.

## Boundaries

Inherits all boundaries from `spec/SPEC-test-package.md`, with these deltas:
- **Always:**
  - Keep `questionValidation.ts` and `testPackage.ts` 100% pure (zero React/DOM/`import.meta.glob`/`exercise/` dependencies).
  - Preserve 100% backward compatibility with all V1 `exercise/*.json` files and V1 `version: 1` test packages (including deterministic V1 MCQ `QuestionId`s).
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` from `workspace/`.
- **Ask first:**
  - Adding any new question type beyond `mcq`, `multi_select`, and `true_false` (e.g., `short_answer`).
- **Never:**
  - Modify any of the 14 existing English question JSON contents to force them to add `"type": "mcq"` (the parser must handle omitted `"type"` seamlessly).
  - Bundle `exercise/**/*.json` into `workspace/dist/`.

## Success Criteria

1. `Question` is a strict discriminated union (`McqQuestion | MultiSelectQuestion | TrueFalseQuestion`) and `TestDefinition` / `LoadedTest` support `version: 1 | 2` and `subject`.
2. All 14 existing English banks (moved under `exercise/english/`) and `workspace/public/tests/sample-past-simple.json` validate with zero JSON edits and preserve their exact V1 deterministic `QuestionId`s.
3. New multi-subject banks (`exercise/math/ham-so-va-hinh-hoc.json`, `exercise/chemistry/hoa-hoc-co-ban.json`) and published V2 sample test (`workspace/public/tests/sample-multi-subject.json`) validate cleanly via `questionBanks.test.ts`.
4. `questionValidation.test.ts` and `testPackage.test.ts` pass 100% covering all valid and invalid `mcq`, `multi_select`, `true_false`, `points`, `subject`, and `version` paths.
5. `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/` with zero production leakage of `exercise/` or `TeacherBuilder`.

## Out of Scope (Deferred)

- **Short Answer (`short_answer` / "Trả lời ngắn") schema & numeric tolerance matching:** Deferred to V3.
- **Exam taking UI, MOET 2025 progressive Đúng/Sai grading, and Vietnamese student UI:** Covered by `spec/SPEC-exam-runner-v2.md`.
- **Teacher Builder multi-subject/type filtering, `<RichContent />` preview, and Vietnamese builder UI:** Covered by `spec/SPEC-teacher-builder-v2.md`.

## Open Questions

None — resolved during review:
1. Enforce unique `options` (`new Set(options).size === options.length`) for both `mcq` and `multi_select`.
2. Move all 14 existing English JSON banks into `exercise/english/*.json` (while continuing to support flat `exercise/*.json`).
