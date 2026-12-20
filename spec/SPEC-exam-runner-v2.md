# Spec Delta: `exam-runner-v2` (Multi-Type Exam UI, MOET 2025 Grading & Vietnamese Student UX)

Status: implemented
Module id: `exam-runner-v2` (see `spec/capability-map.md`)
Base spec: `spec/SPEC-exam-runner.md` *(V1 — implemented)*
Depends on: `rich-content` (`spec/SPEC-rich-content.md`), `test-package-v2` (`spec/SPEC-test-package-v2.md`)

## Objective

Upgrade the student-facing Azota-style exam experience (`#/` and `#/t/:token`) from an English-only single-choice MCQ runner (V1) into a full-Vietnamese, multi-subject, multi-type exam runner (V2) that:

1. **Supports all three V2 question types interactively and accessibly:**
   - `mcq` — Single-choice multiple choice (radio cards).
   - `multi_select` — Multi-select multiple choice ("Chọn nhiều đáp án đúng", checkbox cards).
   - `true_false` — Vietnamese `"Đúng / Sai"` grouped-statement questions (`a, b, c, d` rows with per-statement `Đúng` / `Sai` selection and partial-progress tracking).
2. **Grades accurately using weighted points and MOET 2025 progressive Đúng/Sai scoring:**
   - Per-question `points` weight via `getQuestionPoints(q)` (default `1`).
   - Exact-match (all-or-nothing) grading for `mcq` and `multi_select`.
   - MOET 2025 progressive partial-credit scale for 4-statement `true_false` (`0 -> 0%`, `1 -> 10%`, `2 -> 25%`, `3 -> 50%`, `4 -> 100%` of `points`), with proportional fallback (`correct / N * points`) when `N ≠ 4`.
   - Weighted 10-point Azota normalization: `(earnedPoints / totalPoints) * 10`, preserving exact V1 scores for all V1 tests.
3. **Renders rich academic content everywhere students read questions, choices, or explanations** via `<RichContent />` (Markdown, GFM tables, KaTeX + `mhchem`, static images, sanitized SVG, lazy-loaded Mermaid diagrams, and clean `@media print` output).
4. **Persists multi-type drafts and graded results safely** in a versioned `localStorage` namespace (`azota-exam-v2:<token>`).
5. **Delivers 100% Vietnamese, subject-agnostic student UI** across `index.html`, `AppShell`, `AccessGate`, `TestRunner`, `ExamIntro`, `ExamTimer`, `QuestionPalette`, `SubmitConfirmDialog`, `ExamScorecard`, and clipboard summary output.

## Current Behavior

In V1 (`spec/SPEC-exam-runner.md`, plus transitional `q.type === "mcq"` guards added during `test-package-v2`):
- `examSession.ts` only accepts `answers: Record<QuestionId, string>`, grades only `mcq` (`multi_select` and `true_false` always score `0`), computes unweighted `correctCount / totalQuestions * 10`, and formats English summary text.
- `examStorage.ts` persists under `azota-exam-v1:<token>` (`version: 1`) with `answers: Record<QuestionId, string>` and requires `optionOrders[id].length >= 2` for every question (incompatible with `true_false` drafts).
- `useExamStore.ts` only exposes `selectAnswer(questionId, option: string)`.
- `TestRunner.tsx` and `ExamScorecard.tsx` render raw plain-text strings (no `<RichContent />`), only render single-choice radio options, and cannot interact with `multi_select` or `true_false` questions.
- All student UI labels, messages, navigation hints, dialogs, and branding (`"Grammar Exam"`) are in English.

## New Behavior

### 1. Multi-Type Answer Model & Grading Contract (`workspace/src/utils/examSession.ts`)

#### Answer & Completion Types

```ts
export type McqAnswer = {
  type: "mcq";
  selected: string;
};

export type MultiSelectAnswer = {
  type: "multi_select";
  selected: string[];
};

export type TrueFalseAnswer = {
  type: "true_false";
  responses: Record<string, boolean>;
};

export type StudentAnswer = McqAnswer | MultiSelectAnswer | TrueFalseAnswer;

export type AnswerProgressStatus = "unanswered" | "partial" | "complete";
export type GradedItemStatus = "correct" | "partial" | "incorrect" | "unanswered";
```

- `getAnswerProgressStatus(question: Question, answer: StudentAnswer | undefined): AnswerProgressStatus`:
  - `mcq`: `"complete"` when `answer?.type === "mcq"` and `answer.selected` is a valid option; otherwise `"unanswered"`.
  - `multi_select`: `"complete"` when `answer?.type === "multi_select"` and `answer.selected.length > 0`; otherwise `"unanswered"`.
  - `true_false`: counts valid statement IDs from `question.statements` having a `boolean` value in `answer.responses`:
    - `0` → `"unanswered"`
    - `0 < count < question.statements.length` → `"partial"`
    - `count === question.statements.length` → `"complete"`

#### Shuffling Rules (`prepareExamOrder`)

- `settings.shuffleQuestions === true`: shuffles `questionOrder` across all question types.
- `settings.shuffleOptions === true`:
  - `mcq` and `multi_select`: shuffles `question.options` into `optionOrders[id]`.
  - `true_false`: **preserves canonical statement order (`a, b, c, d`)** (`optionOrders[id]` is omitted / not required), because Vietnamese Đúng/Sai statements follow progressive difficulty and may reference earlier statements.

#### Grading Rules (`gradeQuestion` & `gradeExam`)

```ts
export type GradedTrueFalseStatement = {
  id: string;
  text: string;
  chosen: boolean | null;
  expected: boolean;
  correct: boolean;
  explanation?: string;
};

export type GradedQuestion = {
  questionId: QuestionId;
  question: Question;
  answer: StudentAnswer | null;
  status: GradedItemStatus;
  correct: boolean; // true iff status === "correct" (full credit)
  earnedPoints: number;
  maxPoints: number;
  statementResults?: GradedTrueFalseStatement[]; // present iff question.type === "true_false"
};

export type ExamResult = {
  token: TestToken;
  testTitle: string;
  testSubject: string;
  studentName: string;
  startedAt: string;
  submittedAt: string;
  submitReason: SubmitReason;
  durationSeconds: number;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  partialCount: number;
  earnedPoints: number;
  totalPoints: number;
  scoreOutOf10: number;
  items: GradedQuestion[];
};
```

- **Rounding helper:** `roundPoints(value) = Math.round(value * 10000) / 10000` to eliminate IEEE-754 floating-point drift (e.g., `0.1 + 0.2`).
- **`mcq`:**
  - `maxPoints = getQuestionPoints(question)`
  - Unanswered (`answer === null`) → `status: "unanswered"`, `earnedPoints: 0`.
  - `answer.selected === question.correctAnswer` → `status: "correct"`, `earnedPoints: maxPoints`.
  - Otherwise → `status: "incorrect"`, `earnedPoints: 0`.
- **`multi_select` (exact match / all-or-nothing):**
  - `maxPoints = getQuestionPoints(question)`
  - Unanswered (`answer === null` or `answer.selected.length === 0`) → `status: "unanswered"`, `earnedPoints: 0`.
  - Exact set equality between `new Set(answer.selected)` and `new Set(question.correctAnswers)` (order-independent) → `status: "correct"`, `earnedPoints: maxPoints`.
  - Any missing correct option or extra wrong option → `status: "incorrect"`, `earnedPoints: 0`.
- **`true_false` (MOET 2025 progressive partial scoring):**
  - `maxPoints = getQuestionPoints(question)`
  - Evaluates every statement `s` in `question.statements`:
    - `chosen = typeof answer?.responses[s.id] === "boolean" ? answer.responses[s.id] : null`
    - `correct = chosen !== null && chosen === s.correct`
  - Let `N = question.statements.length` and `k` = count of statements with `correct === true`:
    - If `N === 4`: MOET 2025 progressive ratio table: `MOET_4_RATIOS = [0, 0.1, 0.25, 0.5, 1.0]` (`earnedPoints = roundPoints(maxPoints * MOET_4_RATIOS[k])`).
    - If `N !== 4`: proportional fallback (`earnedPoints = roundPoints(maxPoints * (k / N))`).
  - `status`:
    - `0` statements answered → `"unanswered"`
    - `k === N` → `"correct"`
    - `earnedPoints > 0` → `"partial"`
    - otherwise → `"incorrect"`
- **Exam totals:**
  - `totalPoints = roundPoints(sum(item.maxPoints))`
  - `earnedPoints = roundPoints(sum(item.earnedPoints))`
  - `scoreOutOf10 = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 1000) / 100 : 0`
  - `answeredCount` = count of items with `status !== "unanswered"`
  - `correctCount` = count of items with `status === "correct"`
  - `partialCount` = count of items with `status === "partial"`
- **Formatting helpers:**
  - `formatPoints(value: number): string` — compact decimal without trailing zeros (e.g., `1`, `0.25`, `2.5`, `3.25`).
  - `formatScoreOutOf10(score: number): string` — unchanged (`8.0`, `7.25`).
  - `formatDuration(seconds: number): string` — Vietnamese duration (`"45 giây"`, `"5 phút 12 giây"`, `"1 giờ 2 phút 5 giây"`).
  - `formatSummaryText(result: ExamResult): string` — Vietnamese plain-text scorecard summary for clipboard sharing (test title, subject if present, student name if present, 10-point score, raw points, full/partial question counts, duration, submission time in `vi-VN`, and timeout notice if applicable).

### 2. Versioned Storage Persistence (`workspace/src/utils/examStorage.ts`)

- Storage key prefix: `"azota-exam-v2:"` (`getExamStorageKey(token)` returns `azota-exam-v2:${token}`).
- Record `version: 2` on both `ExamDraftRecord` and `ExamSubmittedRecord`.
  - Legacy `azota-exam-v1:<token>` records are cleanly ignored (no crash or cross-version state corruption).
- `loadStoredExam(token, expectedQuestions: readonly ParsedQuestion[], storage?)` validates untrusted JSON strictly against the loaded `ParsedQuestion[]`:
  - **Draft (`status: "in_progress"`):**
    - `questionOrder` is an exact permutation of `expectedQuestions` IDs.
    - For every `mcq` and `multi_select` question, `optionOrders[id]` is an exact permutation of `question.options`. For `true_false`, `optionOrders[id]` is optional (ignored or empty).
    - Every entry in `answers` is validated against its question's `type`:
      - `mcq`: `selected` must be in `question.options`.
      - `multi_select`: `selected` must be a non-empty array of unique strings all present in `question.options`.
      - `true_false`: `responses` must be a plain object; only entries whose keys are valid statement IDs and values are `boolean` are kept; empty maps are omitted.
      - Mismatched or invalid answer entries are safely dropped rather than crashing draft resume.
  - **Submitted (`status: "submitted"`):**
    - Validates `result` numeric bounds (`0 <= earnedPoints <= totalPoints`, `0 <= scoreOutOf10 <= 10`, `answeredCount <= totalQuestions`, `correctCount + partialCount <= totalQuestions`), every `GradedQuestion` item (`validateQuestion()`, valid `status`, valid `answer`, and matching `statementResults` for `true_false`), and exact question ID set match.
    - All `localStorage` access remains wrapped in `try/catch`.

### 3. Store State Machine (`workspace/src/stores/useExamStore.ts`)

- State `answers: Record<QuestionId, StudentAnswer>`.
- Dedicated type-safe actions (all strictly no-op unless `phase === "taking"`, `questionId` is in `questionOrder`, and the target question matches the expected `type`):
  - `selectMcqAnswer(questionId: QuestionId, option: string): void` — validates `question.type === "mcq"` and `option` is in `optionOrders[questionId]`; stores `{ type: "mcq", selected: option }` and persists draft.
  - `toggleMultiSelectAnswer(questionId: QuestionId, option: string): void` — validates `question.type === "multi_select"` and `option` is in `optionOrders[questionId]`; toggles `option` in `selected[]` (removes `answers[questionId]` when `selected` becomes empty) and persists draft.
  - `setTrueFalseAnswer(questionId: QuestionId, statementId: string, value: boolean): void` — validates `question.type === "true_false"` and `statementId` exists in `question.statements`; updates `responses[statementId] = value` and persists draft.
- All existing lifecycle actions (`loadTest`, `startExam`, `toggleFlag`, `goToQuestion`, `goNext`, `goPrev`, `submitExam`, `retakeExam`, `reset`), race-condition guards (`requestSeq`), expired-draft timeout auto-submit, and `allowRetake: false` lock are preserved.

### 4. Full Vietnamese Student UI & `<RichContent />` Integration

#### Document & Shell (`workspace/index.html`, `workspace/src/components/AppShell.tsx`)
- `index.html`: `<html lang="vi">` and `<title>Đề Thi Trực Tuyến</title>`.
- `AppShell`:
  - Subject-agnostic brand title: `"Đề Thi Trực Tuyến"` + subtitle `"Thi qua liên kết riêng"`.
  - Dev-only button (`import.meta.env.DEV`): `"Soạn đề (GV)"` linking to `#/teacher`.
  - Theme toggle button: `"Sáng"` / `"Tối"` with Vietnamese `aria-label` (`"Chuyển sang giao diện sáng"` / `"Chuyển sang giao diện tối"`).

#### Access Gate (`workspace/src/pages/AccessGate.tsx`)
- Full Vietnamese copy:
  - Heading: `"Mở bài kiểm tra"`
  - Description: `"Dán đường dẫn bài thi hoặc nhập mã đề do giáo viên cung cấp. Mỗi liên kết mở một bài kiểm tra riêng biệt."`
  - Label: `"Đường dẫn hoặc mã đề"`, placeholder: `"Dán liên kết hoặc nhập mã đề..."`
  - Validation error: `"Vui lòng nhập mã đề hợp lệ hoặc dán đúng đường dẫn bài thi từ giáo viên."`
  - Submit button: `"Mở bài thi"`
- Preserves strict zero-catalog isolation (no list or hints of available tests).

#### Test Loading & Error States (`workspace/src/pages/TestRunner.tsx`)
- Loading state: `"Đang tải đề thi..."`.
- Error mapping by `TestLoadErrorCode` (localized in UI without changing pure parser diagnostic messages in `testPackage.ts`):
  - `INVALID_TOKEN`: title `"Đường dẫn đề thi không hợp lệ"`, message `"Liên kết hoặc mã đề không đúng định dạng. Vui lòng kiểm tra lại với giáo viên."`
  - `NOT_FOUND`: title `"Không tìm thấy đề thi"`, message `"Không tìm thấy bài kiểm tra này. Vui lòng kiểm tra lại mã đề hoặc liên kết."`
  - `NETWORK_ERROR`: title `"Không thể tải đề thi"`, message `"Lỗi kết nối mạng. Vui lòng kiểm tra đường truyền và thử lại."` (+ `"Thử lại"` button).
  - `INVALID_SCHEMA`: title `"Lỗi định dạng tệp đề thi"`, message `"Tệp đề thi có lỗi cấu trúc dữ liệu. Vui lòng thông báo cho giáo viên."`
  - Every error screen shows `"Quay lại nhập mã đề"` (`href="#/"`).

#### Exam Intro (`workspace/src/components/exam/ExamIntro.tsx`)
- Back link: `"Nhập mã đề khác"`.
- Metadata pills:
  - Subject pill (when `test.subject` is non-empty).
  - Question count (`"${N} câu hỏi"`).
  - Total points (`"Tổng ${formatPoints(totalPoints)} điểm"`).
  - Time limit (`"${minutes} phút"` or `"Không giới hạn thời gian"`).
  - Explanation policy (`"Xem đáp án & lời giải sau khi nộp"` or `"Chỉ xem điểm sau khi nộp"`).
  - Retake policy (`"Cho phép làm lại"` or `"Chỉ làm 1 lần"`).
- Renders `test.description` via `<RichContent content={test.description} />` when present.
- Instruction box (`"Lưu ý trước khi làm bài"`) in Vietnamese, including a brief note on MOET 2025 progressive scoring whenever the test contains at least one 4-statement `true_false` question (`"Câu Đúng / Sai tính điểm lũy tiến theo chuẩn Bộ GD&ĐT 2025 (1 ý: 10%, 2 ý: 25%, 3 ý: 50%, 4 ý: 100%)."`).
- Required student name input (`"Họ và tên *"`, error `"Vui lòng nhập họ và tên trước khi bắt đầu làm bài."`), button `"Bắt đầu làm bài"`.

#### Exam Taking Screen (`workspace/src/pages/TestRunner.tsx`, `ExamTimer.tsx`, `QuestionPalette.tsx`, `SubmitConfirmDialog.tsx`)
- **Top bar:** `test.title`, `test.subject` pill (if non-empty), student name (if present) + `"Hoàn thành X / N câu"`, `<ExamTimer />` (Vietnamese `aria-label`: `"Thời gian còn lại ${formatted}"`), `"Nộp bài"` button.
- **Storage warning banner:** `"Trình duyệt không hỗ trợ lưu tạm — bài làm sẽ không được giữ lại nếu tải lại trang."`
- **Question card:**
  - Header badges: `"Câu X / N"`, question type badge (`"Trắc nghiệm"`, `"Chọn nhiều đáp án"`, `"Đúng / Sai"`), subject (if different from test subject) + `category · subcategory` pill, points pill (`"${formatPoints(points)} điểm"`), and flag toggle (`"Đánh dấu"` / `"Đã đánh dấu"`).
  - Stem rendered via `<RichContent content={currentQuestion.question} />`.
  - **Type-specific answer controls (zero correctness feedback before submit):**
    1. **`mcq`:** Radio cards (`role="radiogroup"`, `role="radio"`, badges `A, B, C, D...`), option content via `<RichContent content={option} inline />`. Keys `1`–`9` select option `1..options.length`.
    2. **`multi_select`:** Helper label `"Chọn tất cả các đáp án đúng"`, checkbox cards (`role="group"`, `role="checkbox"`, `aria-checked`, check indicator + badge `A, B, C, D...`), option content via `<RichContent content={option} inline />`. Keys `1`–`9` toggle option `1..options.length`.
    3. **`true_false`:** Helper label `"Chọn Đúng hoặc Sai cho từng mệnh đề"` (plus progress `"Đã chọn k / N ý"`). Renders each statement `s` (`a)`, `b)`, `c)`, `d)`...) with `<RichContent content={s.text} inline />` and a per-statement 2-button `role="radiogroup"` (`"Đúng"` and `"Sai"`) with clear selected states and accessible labels (`"Mệnh đề a: Đúng"`, `"Mệnh đề a: Sai"`). Numeric keys `1`–`9` are disabled on `true_false` to avoid accidental selections; `←`/`→` and `F` remain active.
  - **Footer:** `"Câu trước"`, contextual Vietnamese shortcut hint, `"Câu tiếp"` or `"Kiểm tra & Nộp bài"`.
- **Question Navigator (`QuestionPalette.tsx`):**
  - Header: `"Danh sách câu hỏi"` + `"X / N hoàn thành"`.
  - Distinguishes 5 visual/accessible states: `Đã làm` (complete), `Làm dở` (partial `true_false` — distinct dashed/amber border styling), `Chưa làm` (unanswered), `Đánh dấu` (flag badge), `Đang xem` (accent ring).
  - Vietnamese `aria-label` per button (e.g., `"Câu 2, làm dở (2/4 ý), đã đánh dấu, đang xem"`).
- **Submit Confirmation (`SubmitConfirmDialog.tsx`):**
  - Vietnamese copy: `"Xác nhận nộp bài?"`, 3-column summary (`Đã hoàn thành`, `Chưa xong`, `Đánh dấu`), specific warning if there are unanswered questions and/or partially-answered `true_false` questions (`"Bạn còn X câu chưa làm và Y câu Đúng / Sai chưa chọn đủ tất cả các ý."`), buttons `"Tiếp tục làm bài"` and `"Nộp bài"`.

#### Scorecard & Rich Review (`workspace/src/components/exam/ExamScorecard.tsx`)
- **Scorecard Header:** `"Kết quả bài làm"`, `result.testTitle`, `result.testSubject` pill (if non-empty), timeout pill (`"Tự động nộp khi hết giờ"`).
- **Score Summary Grid:**
  - Left: `"Điểm (thang 10)"` → `${formatScoreOutOf10(result.scoreOutOf10)} / 10`.
  - Right: `"Tổng điểm thô"` → `${formatPoints(result.earnedPoints)} / ${formatPoints(result.totalPoints)} điểm`, plus `"Đúng hoàn toàn: ${correctCount} / ${totalQuestions}"` (and `"Đạt điểm một phần: ${partialCount}"` when `partialCount > 0`), plus `"Đã trả lời ${answeredCount} / ${totalQuestions} câu"`.
- **Metadata pills:** student name (if present), `"Thời gian làm bài: ${formatDuration(durationSeconds)}"`, `"Nộp lúc ${new Date(submittedAt).toLocaleString('vi-VN')}"`.
- **Actions (`.no-print`):** `"Sao chép kết quả"` / `"Đã sao chép"`, `"In / Lưu PDF"`, `"Làm lại bài"` (only when `settings.allowRetake === true`), `"Mở đề khác"` (`href="#/"`).
- **Answer & Explanation Review (when `settings.showExplanations === true`):**
  - Heading: `"Chi tiết bài làm"`.
  - Filter tabs (`.no-print`): `"Tất cả (${totalQuestions})"`, `"Chưa đạt tối đa (${notFullCount})"` (includes `incorrect`, `partial`, `unanswered`), `"Đúng hoàn toàn (${correctCount})"`.
  - Each question card renders:
    - Header: `"Câu ${number}"`, question type pill, `category · subcategory` pill, earned/max points pill (`"${formatPoints(earnedPoints)} / ${formatPoints(maxPoints)} điểm"`), status badge (`"Đúng"` / `"Đúng một phần"` / `"Sai"` / `"Bỏ trống"`).
    - Stem via `<RichContent content={item.question.question} />`.
    - Type-specific answer comparison:
      - `mcq`: `"Bạn chọn"` (`<RichContent inline />` or `"Chưa chọn"`) vs. `"Đáp án đúng"` (`<RichContent inline />`).
      - `multi_select`: `"Bạn chọn"` (all chosen options rendered via `<RichContent inline />`, highlighting wrong extras vs. matched choices, or `"Chưa chọn"`) vs. `"Đáp án đúng"` (all `correctAnswers` via `<RichContent inline />`).
      - `true_false`: Responsive per-statement breakdown rows (`a)`, `b)`, `c)`, `d)`...) showing `<RichContent content={s.text} inline />`, `"Bạn chọn"` (`Đúng` / `Sai` / `Bỏ trống`), `"Đáp án"` (`Đúng` / `Sai`), per-statement correctness icon, and optional per-statement `explanation` via `<RichContent content={s.explanation} inline />`.
    - Overall explanation box: `"Giải thích:"` + `<RichContent content={item.question.explanation} />`.
- **Hidden Explanations Notice (when `settings.showExplanations === false`):**
  - `"Đáp án chi tiết và lời giải đã được ẩn cho bài kiểm tra này."`
- **Print Styles:** All interactive controls use `.no-print`; `<RichContent />` tables, KaTeX, SVG, and Mermaid SVGs print cleanly without clipping (`workspace/src/index.css` already provides `@media print` rules from `rich-content`).

## Project Structure

Files modified by `exam-runner-v2`:

```text
workspace/
├── index.html                                  → lang="vi", subject-agnostic Vietnamese title
└── src/
    ├── components/
    │   ├── AppShell.tsx                        → Subject-agnostic Vietnamese header & theme toggle
    │   └── exam/
    │       ├── ExamIntro.tsx                   → Vietnamese intro, subject/points pills, RichContent description, MOET 2025 note
    │       ├── ExamTimer.tsx                   → Vietnamese aria-label
    │       ├── QuestionPalette.tsx             → Multi-type status (complete / partial / unanswered / flagged) + Vietnamese UI
    │       ├── SubmitConfirmDialog.tsx         → Unanswered + partial Đúng/Sai warnings + Vietnamese UI
    │       └── ExamScorecard.tsx               → Weighted 10-pt + raw points, RichContent review for mcq/multi_select/true_false + Vietnamese UI
    ├── pages/
    │   ├── AccessGate.tsx                      → Vietnamese access gate (zero public catalog preserved)
    │   └── TestRunner.tsx                      → Multi-type interactive UI (MCQ, Multi-select, Đúng/Sai), RichContent, Vietnamese copy
    ├── stores/
    │   ├── useExamStore.ts                     → Multi-type StudentAnswer state & actions, v2 storage integration
    │   └── useExamStore.test.ts                → Updated + expanded lifecycle tests for all 3 question types
    └── utils/
        ├── examSession.ts                      → StudentAnswer, getAnswerProgressStatus, MOET 2025 + weighted grading, Vietnamese formatters
        ├── examSession.test.ts                 → Comprehensive tests for mcq, multi_select, true_false (N=4 MOET & N!=4), weighted scores, V1 parity
        ├── examStorage.ts                      → azota-exam-v2:<token> (version: 2) strict validation for drafts & submitted results
        └── examStorage.test.ts                 → Round-trip, corrupt payload, type-mismatch sanitization, and V1-ignore tests
```

## Testing Strategy

- **Framework:** Vitest (`npm run test` from `workspace/`, `jsdom` for component/rich-content tests).
- **Unit tests:**
  - `examSession.test.ts`:
    - `mcq` grading (correct, incorrect, unanswered, custom `points`).
    - `multi_select` exact-match grading (exact match in any order = full points; subset = 0; superset = 0; unanswered = 0).
    - `true_false` MOET 2025 progressive scoring for `N = 4` (`0 -> 0%`, `1 -> 10%`, `2 -> 25%`, `3 -> 50%`, `4 -> 100%`, including custom `points` like `1`, `2`, `0.5`) and proportional fallback for `N = 2`, `N = 3`, `N = 5`.
    - Mixed-type weighted 10-point score calculation (e.g., matching `sample-multi-subject.json` weights `0.25 + 1 + 0.5 + 0.25 + 0.25 + 1 = 3.25`) and exact V1 score parity when all questions are `points: 1` MCQs.
    - `getAnswerProgressStatus()` for all 3 types including `"partial"` for incomplete `true_false`.
    - `prepareExamOrder()` shuffles `mcq`/`multi_select` options when `shuffleOptions: true` while keeping `true_false` statements canonical.
    - Vietnamese `formatDuration()` and `formatSummaryText()`.
  - `examStorage.test.ts`:
    - Round-trip persistence of V2 drafts & submitted results across all 3 question types under `azota-exam-v2:<token>`.
    - Cleanly ignores V1 `azota-exam-v1:<token>` records and corrupt JSON.
    - Drops invalid answer entries (wrong type, unknown option, unknown statement ID, non-boolean statement response) without crashing resume.
    - Rejects drafts with stale question IDs or mismatched option sets on `mcq`/`multi_select`, while accepting `true_false` questions with no `optionOrders` entry.
  - `useExamStore.test.ts`:
    - Full V2 lifecycle across mixed `mcq` + `multi_select` + `true_false` test: `loadTest` → `startExam` → `selectMcqAnswer` / `toggleMultiSelectAnswer` (including toggle-off removal) / `setTrueFalseAnswer` → reload draft resume → `submitExam` (manual & expired-draft timeout) → `retakeExam` (`allowRetake: true` vs. `false`).
    - Guards against wrong-type actions (e.g., calling `selectMcqAnswer` on a `true_false` question is a safe no-op).
- **Production build & bundle verification:**
  - `npm run build` succeeds; `mermaid` emits as a separate lazy chunk (not in main entry chunk); `workspace/dist/assets/*.js` contains zero `exercise/**/*.json` content and zero `TeacherBuilder` code.
- **Runtime browser verification:**
  - Verify `#/` (Vietnamese Access Gate), `#/t/sample-past-simple` (V1 backward compatibility), `#/t/sample-multi-subject` (full V2 flow: LaTeX, `mhchem`, GFM table, inline SVG, lazy Mermaid diagram, MCQ + Multi-select + Đúng/Sai partial & complete states, reload draft resume, submit confirmation, MOET 2025 scorecard & per-statement review, Light/Dark theme), and `#/t/does-not-exist` (Vietnamese 404 screen).

## Boundaries

Inherits all boundaries from `spec/SPEC-exam-runner.md`, with these additions:
- **Always:**
  - Render all student-facing question stems, options, statements, and explanations through `<RichContent />` (never raw `dangerouslySetInnerHTML` outside `rich-content`).
  - Keep `examSession.ts`, `examStorage.ts`, and `useExamStore.ts` free of any `exercise/` or `import.meta.glob` imports.
  - Preserve 100% compatibility with V1 published tests (`workspace/public/tests/sample-past-simple.json`).
  - Run `npm run test`, `npm run check`, `npm run lint`, and `npm run build` from `workspace/`.
- **Ask first:**
  - Adding any new npm dependencies (zero new dependencies required for `exam-runner-v2`).
  - Changing the `Question` or `TestDefinition` JSON contracts established in `spec/SPEC-test-package-v2.md`.
- **Never:**
  - Reveal correctness or partial score before `phase === "submitted"`.
  - Statically import `mermaid` in any exam component or utility (must remain strictly lazy via `<RichContent />` -> `mermaidRenderer.ts`).
  - Expose a public catalog of tests on `#/`.

## Success Criteria

1. `#/t/sample-multi-subject` runs end-to-end in Vietnamese: Intro (subject + total points + MOET 2025 note + required name) → Taking (`mcq`, `multi_select`, and `true_false` interactive UI; LaTeX, `mhchem`, GFM table, inline SVG, and lazy Mermaid render cleanly in Light & Dark themes; partial Đúng/Sai tracked in palette & submit dialog; reload preserves all 3 answer shapes) → Submitted (weighted 10-point + raw points + MOET 2025 partial credit + rich per-statement review + Vietnamese clipboard summary + print view).
2. `#/t/sample-past-simple` (V1 `version: 1` test) continues to load, run, resume, grade, and review identically to V1 with zero JSON edits.
3. `#/` renders the Vietnamese Access Gate with zero public test catalog; `#/t/does-not-exist` shows the localized Vietnamese 404 screen.
4. `npm run test`, `npm run check`, `npm run lint`, and `npm run build` all pass from `workspace/`, with `mermaid` split into a lazy chunk and zero `exercise/` or `TeacherBuilder` leakage in `workspace/dist/`.

## Out of Scope (Deferred)

- **Dev-only Teacher Builder V2 (`#/teacher`):** Covered by `spec/SPEC-teacher-builder-v2.md` (next module).
- **Short Answer (`short_answer` / "Trả lời ngắn"):** Deferred to V3.
- **Custom per-test scoring rubrics (overriding MOET 2025 or partial credit on `multi_select`):** Deferred to V3.
- **All-questions-on-one-page exam mode / anti-cheat tab tracking / backend gradebook:** Deferred to V3.

## Open Questions

None — all core decisions were confirmed during the V2 planning & capability-map phase. Three implementation defaults are documented above for confirmation before planning:
1. **`shuffleOptions: true` on `true_false`:** Preserves canonical `a, b, c, d` statement order (while shuffling `mcq` and `multi_select` options).
2. **`localStorage` namespace:** Uses clean `azota-exam-v2:<token>` (`version: 2`) so legacy V1 drafts cannot corrupt V2 multi-type state.
3. **Partial `true_false` tracking:** Questions with some (but not all) statements answered show a distinct `"Làm dở"` indicator in the Question Navigator and trigger a warning in the Submit Confirmation dialog.
