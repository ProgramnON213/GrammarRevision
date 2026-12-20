# Spec Delta: `teacher-builder-v2` (Multi-Subject Filtering, Rich Preview & Vietnamese Teacher Builder)

Status: implemented
Module id: `teacher-builder-v2` (see `spec/capability-map.md`)
Base spec: `spec/SPEC-teacher-builder.md` *(V1 — implemented)*
Depends on: `rich-content` (`spec/SPEC-rich-content.md`), `test-package-v2` (`spec/SPEC-test-package-v2.md`)

## Objective

Upgrade the dev-only local Teacher Test Builder (`#/teacher`, strictly gated behind `import.meta.env.DEV`) from an English-only MCQ grammar composer (V1) into a full-Vietnamese, multi-subject, multi-type V2 test composer that:

1. **Discovers nested `exercise/<subject>/*.json` banks with automatic subject inference** (via `inferSubjectFromPath()`), while keeping flat `exercise/*.json` files supported.
2. **Emits schema-validated V2 test packages (`version: 2`)** with optional `subject`, mixed `mcq` / `multi_select` / `true_false` questions, and live total-points / question-type summaries.
3. **Provides multi-subject & multi-type filtering plus live `<RichContent />` preview** in `QuestionPicker` (Markdown, GFM tables, KaTeX + `mhchem`, static images, inline SVG, and lazy Mermaid diagrams) with an expandable detail preview for options, Đúng/Sai statements, and explanations.
4. **Delivers 100% Vietnamese Teacher Builder UI** across `TeacherBuilder`, `TestMetadataForm`, and `QuestionPicker`, while preserving **zero production bundle leakage** (`workspace/dist/assets/*.js` must never contain `TeacherBuilder`, `teacherBank`, or any `exercise/**/*.json` content).

## Current Behavior

In V1 (`spec/SPEC-teacher-builder.md`, plus the minimal `getAnswerSummary()` guard added during `test-package-v2`):
- `teacherBank.ts` calls `parseQuestionsValue(label, payload)` without passing `defaultSubject`, so legacy banks moved into `exercise/english/*.json` do not inherit `subject: "Tiếng Anh"`.
- `teacherBuilder.ts` hardcodes `version: 1`, has no `subject` field on `TeacherDraftInput`, and has no helper to summarize total points or question-type counts.
- `TestMetadataForm.tsx` has no `subject` input and uses English copy.
- `QuestionPicker.tsx` only filters by `category`, `subcategory`, and `search` (no `subject` or `type` filter), renders raw plain text (showing unrendered LaTeX/Markdown/SVG/Mermaid source), does not display question type or per-question `points` / total points, and uses English copy.
- `TeacherBuilder.tsx` uses English copy and does not surface subject or total-point summaries.

## New Behavior

### 1. Multi-Subject Bank Loader (`workspace/src/utils/teacherBank.ts`)

- Keeps `import.meta.glob<unknown>("../../../exercise/**/*.json", { eager: true, import: "default" })` strictly inside the dev-only module.
- Passes `{ defaultSubject: inferSubjectFromPath(label) }` into `parseQuestionsValue(label, payload, [], { defaultSubject })` so:
  - `exercise/english/*.json` items automatically inherit `subject: "Tiếng Anh"` (without editing legacy JSON files).
  - `exercise/math/*.json` inherits `"Toán"`, `exercise/chemistry/*.json` inherits `"Hóa học"`, etc.
  - Explicit per-question `subject` inside a JSON file takes precedence over the folder-inferred default (already guaranteed by `normalizeQuestion()`).
- Exports a pure helper `buildTeacherBankFromEntries(entries: ReadonlyArray<readonly [string, unknown]>): TeacherBankData` called by `loadTeacherQuestionBank()` so bank loading + subject inference + deduplication can be unit-tested directly without relying on Vite's `import.meta.glob`.

### 2. V2 Test Assembly & Summary Helpers (`workspace/src/utils/teacherBuilder.ts`)

- Extend `TeacherDraftInput`:
  ```ts
  export type TeacherDraftInput = {
    token: string;
    title: string;
    subject?: string;
    description?: string;
    createdAt?: string;
    settings: TestSettings;
    questions: readonly ParsedQuestion[];
  };
  ```
- `buildValidatedTestDefinition(input: TeacherDraftInput)`:
  - Emits `version: 2`.
  - Trims `subject`; includes `subject` on the resulting `TestDefinition` when non-empty and omits it when blank.
  - Validates the assembled `TestDefinition` through `parseTestDefinition(`${token || "draft"}.json`, definition, token || undefined)`.
- Export `SelectedQuestionsSummary` and `summarizeSelectedQuestions(questions: readonly ParsedQuestion[]): SelectedQuestionsSummary`:
  ```ts
  export type SelectedQuestionsSummary = {
    totalQuestions: number;
    totalPoints: number;
    byType: Record<QuestionType, number>;
    subjects: string[];
  };
  ```
  - Computes `totalPoints` via `roundPoints(sum(getQuestionPoints(q)))`.
  - Counts `mcq`, `multi_select`, and `true_false` selections.
  - Lists sorted unique non-empty `subject` values across the selected questions.

### 3. Full Vietnamese Teacher Builder UI

#### Metadata & Settings (`workspace/src/components/teacher/TestMetadataForm.tsx`)
- Heading: `"1. Thông tin & quy định đề thi"`.
- Fields:
  - `"Tên đề thi *"` (`title`, 1–160 chars, placeholder `"VD: Kiểm tra giữa kỳ 1 — Hàm số & Hóa vô cơ"`).
  - `"Môn học (tùy chọn)"` (`subject`, max 80 chars, `<input list="teacher-subject-suggestions">` populated with discovered bank subjects + `"Tổng hợp"`, placeholder `"VD: Toán, Hóa học, Tiếng Anh, Tổng hợp..."`).
  - `"Mô tả / hướng dẫn (tùy chọn)"` (`description`, helper noting Markdown/LaTeX is supported on the student intro screen).
  - `"Mã đề (token) *"` + `"Tạo mã mới"` button + Vietnamese validity feedback (`"Mã hợp lệ (4–64 ký tự, an toàn cho URL)."` / `"Dùng 4–64 ký tự: bắt đầu bằng chữ/số, gồm chữ cái, số, dấu - hoặc _."`).
  - `"Đường dẫn gốc gửi học sinh"` (`shareBaseUrl`, persisted under `azota-teacher-base-url-v1`).
- Exam rules (`"Quy định làm bài"`):
  - Time limit toggle: `"Giới hạn thời gian"` (`phút (1–300)` or `"Không giới hạn thời gian"`).
  - 5 Vietnamese toggles:
    - `shuffleQuestions`: `"Trộn thứ tự câu hỏi"` — `"Xáo trộn thứ tự các câu hỏi cho mỗi lượt làm bài."`
    - `shuffleOptions`: `"Trộn thứ tự đáp án"` — `"Áp dụng cho trắc nghiệm 1 đáp án và chọn nhiều đáp án; câu Đúng / Sai giữ nguyên ý a, b, c, d."`
    - `showExplanations`: `"Hiển thị đáp án & lời giải sau khi nộp"` — `"Cho phép học sinh xem đáp án đúng và giải thích trên phiếu điểm."`
    - `allowRetake`: `"Cho phép làm lại"` — `"Hiển thị nút Làm lại bài sau khi nộp."`
    - `requireStudentName`: `"Yêu cầu nhập họ và tên"` — `"Bắt buộc học sinh nhập họ tên trước khi bắt đầu làm bài."`

#### Multi-Subject Question Picker with Live `<RichContent />` Preview (`workspace/src/components/teacher/QuestionPicker.tsx`)
- Header: `"2. Chọn câu hỏi"`, pills showing `"${selectedQuestions.length} câu đã chọn"` and `"Tổng ${formatPoints(summary.totalPoints)} điểm"` (plus compact breakdown by question type when `selectedQuestions.length > 0`).
- **5 Cascading Filters:**
  1. `Môn học` (`subject`: `"ALL"` `"Tất cả môn học"` + sorted unique subjects from `bankQuestions`, plus `"__UNASSIGNED__"` `"Chưa phân môn"` only if any question has no `subject`). Changing `subject` resets `category` and `subcategory` to `"ALL"`.
  2. `Dạng câu hỏi` (`questionType`: `"ALL"` `"Tất cả dạng"`, `"mcq"` `"Trắc nghiệm (1 đáp án)"`, `"multi_select"` `"Chọn nhiều đáp án"`, `"true_false"` `"Đúng / Sai"`).
  3. `Chủ đề` (`category`: cascading within selected `subject`). Changing `category` resets `subcategory` to `"ALL"`.
  4. `Chủ đề con` (`subcategory`: cascading within selected `subject` + `category`).
  5. `Tìm kiếm` (`search`: case-insensitive match across `question`, `explanation`, `subject`, `category`, `subcategory`, `options`, and `statements[i].text`).
- **Bulk Actions:** `"Chọn ngẫu nhiên:"` + numeric input + `"Thêm ngẫu nhiên"`, `"Thêm tất cả đang lọc (${unselectedFilteredCount})"`, `"Xóa toàn bộ đã chọn"`.
- **Bank Question Cards (left pane, `INITIAL_VISIBLE_COUNT = 30` with `"Hiển thị tất cả ${N} câu phù hợp"` button):**
  - Renders metadata badges: subject badge (if present), type badge (`"Trắc nghiệm"`, `"Chọn nhiều"`, `"Đúng / Sai"`), `category · subcategory`, and points badge (`"${formatPoints(points)} điểm"`).
  - Renders question stem live via `<RichContent content={item.question.question} />` (supports LaTeX, `mhchem`, GFM tables, images, SVG, and lazy Mermaid).
  - Compact teacher-only answer preview:
    - `mcq`: `"Đáp án:"` + `<RichContent content={q.correctAnswer} inline />`
    - `multi_select`: `"Đáp án:"` + inline chips via `<RichContent inline />`
    - `true_false`: `"Đáp án:"` + `a) Đúng · b) Sai · ...`
  - Action buttons on each card (avoiding nested interactive `<button>` inside `<button>` for strict HTML/WCAG validity!):
    - Primary toggle button: `"Thêm"` / `"Đã thêm"`.
    - Secondary toggle button: `"Xem chi tiết"` / `"Thu gọn"` — expands an inline preview of all options (marking correct ones) or all `true_false` statements (with `Đúng`/`Sai` tags and per-statement notes) plus the `<RichContent />` explanation.
- **Selected Ordered List (right pane):**
  - Header: `"Thứ tự câu đã chọn (${selectedQuestions.length})"` + `"Tổng ${formatPoints(summary.totalPoints)} điểm"`.
  - Shows numbered items with type badge, points badge, `<RichContent />` compact stem preview (or plain clamped preview with inline math), move up/down buttons (`"Đưa câu ${i} lên"`, `"Đưa câu ${i} xuống"`), and remove button (`"Xóa câu ${i}"`).

#### Builder Page & Save/Preview Flow (`workspace/src/pages/TeacherBuilder.tsx`)
- Header pills: `"Chỉ chạy cục bộ (Dev)"`, `"${bank.sources.length} bộ câu hỏi · ${bank.questions.length} câu"`, `"${subjectCount} môn học"`.
- Heading: `"Soạn Đề Thi (Giáo viên)"`; description referencing `exercise/**/*.json` and `workspace/public/tests/`; link `"Về cổng học sinh"` (`#/`).
- Parse-issues warning banner in Vietnamese (when `bank.issues.length > 0`).
- Step 3 card (`"3. Lưu, xem trước & chia sẻ"`):
  - Readiness checklist in Vietnamese:
    - `"Đã nhập tên đề thi (1–160 ký tự)"`
    - `"Mã đề hợp lệ (khó đoán)"`
    - `"Đã chọn ${selectedQuestions.length} câu · Tổng ${formatPoints(summary.totalPoints)} điểm"` (or `"Chọn ít nhất 1 câu hỏi"`)
  - Shareable student link box (`"Liên kết gửi học sinh"`, `"Sao chép liên kết"` / `"Đã sao chép!"`).
  - Actions: `"Lưu vào public/tests/"` / `"Đang lưu..."`, one-click `"Mở xem trước (#/t/${token})"` (once saved), and `"Tải xuống ${token}.json"`.
  - Localized Vietnamese save status and error messages (preserving `POST /__dev/save-test` middleware contract unchanged — `saveTestMiddleware.ts` already validates V2 tests via `parseTestDefinition()`).

## Project Structure

Files added or modified by `teacher-builder-v2`:

```text
workspace/src/
├── pages/
│   └── TeacherBuilder.tsx                      → Vietnamese builder page, subject state, total points/type summary, v2 save/export
├── components/
│   └── teacher/
│       ├── TestMetadataForm.tsx                → Vietnamese metadata/settings form + optional subject field with datalist suggestions
│       ├── QuestionPicker.tsx                  → Subject + Type + Category + Subcategory + Search filters, points/type summary, Vietnamese UX
│       └── BankQuestionCard.tsx                → Focused accessible card with live <RichContent /> preview & expandable options/statements/explanation
└── utils/
    ├── teacherBank.ts                          → Passes defaultSubject via inferSubjectFromPath() + exports testable buildTeacherBankFromEntries()
    ├── teacherBank.test.ts                     → New unit tests verifying nested path subject inference, explicit subject override, and deduplication
    ├── teacherBuilder.ts                       → Emits version: 2, supports optional subject, exports summarizeSelectedQuestions()
    └── teacherBuilder.test.ts                  → Extended unit tests covering version: 2, subject, mixed question types, and summarizeSelectedQuestions()
```

## Testing Strategy

- **Framework:** Vitest (`npm run test` from `workspace/`).
- **Unit tests:**
  - `teacherBank.test.ts`:
    - `buildTeacherBankFromEntries()` infers `"Tiếng Anh"` from `exercise/english/*.json`, `"Toán"` from `exercise/math/*.json`, `"Hóa học"` from `exercise/chemistry/*.json`, preserves explicit per-question `subject` overrides, deduplicates by `QuestionId`, and collects parse issues without dropping valid items.
  - `teacherBuilder.test.ts`:
    - `buildValidatedTestDefinition()` emits `version: 2`, preserves trimmed `subject` (omitting blank `subject`), validates mixed `mcq` + `multi_select` + `true_false` questions, and round-trips cleanly through `serializeTestDefinition()` + `parseTestDefinition()`.
    - `summarizeSelectedQuestions()` accurately computes `totalQuestions`, `totalPoints` (without floating-point drift), `byType` counts, and sorted unique `subjects`.
  - Existing `dev/saveTestMiddleware.test.ts`: add/verify a V2 multi-type test payload saves cleanly through `POST /__dev/save-test`.
- **Production bundle isolation verification:**
  - `npm run build` succeeds; `workspace/dist/assets/*.js` contains **zero** `TeacherBuilder`, `teacherBank`, `save-test`, or `exercise/**/*.json` strings, and `mermaid` stays strictly out of the main entry chunk.
- **Runtime dev-mode browser verification (`npm run dev`):**
  - Open `#/teacher`, verify all 16 banks (`14` English + Math + Chemistry) load with inferred subjects (`Tiếng Anh`, `Toán`, `Hóa học`).
  - Filter by `Môn học` (`Toán`, `Hóa học`, `Tiếng Anh`) and `Dạng câu hỏi` (`Đúng / Sai`, `Chọn nhiều đáp án`, `Trắc nghiệm`), verify live `<RichContent />` rendering (KaTeX, `mhchem`, GFM table, SVG, Mermaid) and `"Xem chi tiết"` toggle.
  - Compose a mixed V2 test, save via `"Lưu vào public/tests/"`, click `"Mở xem trước (#/t/<token>)"`, confirm the saved V2 test loads and renders cleanly in the student `TestRunner`, then remove the temporary test file created during verification so the working tree stays clean.

## Boundaries

Inherits all boundaries from `spec/SPEC-teacher-builder.md`, with these V2 additions:
- **Always:**
  - Keep `TeacherBuilder`, `teacherBank`, and all `exercise/**/*.json` imports strictly behind `import.meta.env.DEV` + lazy import in `App.tsx`.
  - Keep `saveTestMiddleware.ts` strictly behind `command === "serve"` in `vite.config.ts`.
  - Render all rich previews through `<RichContent />` (never raw `dangerouslySetInnerHTML`).
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` + bundle-leak audit from `workspace/`.
- **Ask first:**
  - Adding any new npm dependencies (zero new dependencies required).
  - Adding inline JSON authoring/editing or mutating `exercise/**/*.json` files from the browser.
- **Never:**
  - Bundle `exercise/**/*.json`, `TeacherBuilder`, or `teacherBank` into `workspace/dist/`.
  - Nest interactive `<button>` elements inside `<button>` elements (maintain valid HTML and WCAG 2.1 AA keyboard navigation).

## Success Criteria

1. In dev mode (`npm run dev`), `#/teacher` loads all `exercise/**/*.json` banks (`english`, `math`, `chemistry`) with automatic subject inference and zero parse issues.
2. Teachers can filter by `Môn học`, `Dạng câu hỏi`, `Chủ đề`, `Chủ đề con`, and keyword search, inspect live `<RichContent />` previews (including expandable detail view for options/statements/explanations), and see accurate live `totalPoints` and question-type summaries.
3. Saving a composed mixed-type test writes a schema-valid `version: 2` JSON file to `workspace/public/tests/<token>.json` and opens cleanly via `"Mở xem trước (#/t/<token>)"`.
4. `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/` with zero production leakage of `TeacherBuilder`, `teacherBank`, or `exercise/**/*.json` in `workspace/dist/assets/*.js`.

## Out of Scope (Deferred)

- **Inline question creation/editing forms (writing back to `exercise/**/*.json`):** Deferred to V3.
- **Loading/editing an existing `workspace/public/tests/<token>.json` file in the builder:** Deferred to V3.
- **Drag-and-drop external JSON upload or image asset uploader:** Deferred to V3.

## Open Questions

None — three implementation defaults are documented above for confirmation before planning:
1. **Exported `version`:** Builder emits `version: 2` (with optional trimmed `subject`, omitted when blank).
2. **Subject field:** Free-text input with `<datalist>` suggestions derived from discovered bank subjects + `"Tổng hợp"`.
3. **Preview density & accessibility:** Bank list shows 30 rich cards initially (with `"Hiển thị tất cả"` button) and uses sibling `"Thêm"` + `"Xem chi tiết"` buttons on each card (avoiding nested buttons) so teachers can inspect full options/statements/explanations without slowing down list rendering.
