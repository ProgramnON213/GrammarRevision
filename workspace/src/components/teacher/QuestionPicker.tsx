import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, Shuffle, Trash2, X } from "lucide-react";
import type { ParsedQuestion, QuestionId, QuestionType } from "@/types/grammar";
import { getQuestionPoints } from "@/utils/questionValidation";
import { formatPoints } from "@/utils/examSession";
import { pickRandomQuestions, summarizeSelectedQuestions } from "@/utils/teacherBuilder";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { RichContent } from "@/components/rich/RichContent";
import BankQuestionCard from "@/components/teacher/BankQuestionCard";

type QuestionPickerProps = {
  bankQuestions: readonly ParsedQuestion[];
  selectedQuestions: readonly ParsedQuestion[];
  onToggleQuestion: (item: ParsedQuestion) => void;
  onAddQuestions: (items: readonly ParsedQuestion[]) => void;
  onRemoveQuestion: (id: QuestionId) => void;
  onMoveQuestion: (index: number, direction: -1 | 1) => void;
  onClearSelected: () => void;
};

type TypeFilter = "ALL" | QuestionType;

const INITIAL_VISIBLE_COUNT = 30;
const UNASSIGNED_SUBJECT = "__UNASSIGNED__";

const SELECT_CLASS =
  "mt-1.5 w-full rounded-xl bg-white/80 px-3 py-2 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-[#191816]";

function getQuestionTypeShort(type: QuestionType): string {
  switch (type) {
    case "mcq":
      return "Trắc nghiệm";
    case "multi_select":
      return "Chọn nhiều";
    case "true_false":
      return "Đúng / Sai";
  }
}

function getSearchableText(q: ParsedQuestion["question"]): string {
  const parts = [q.subject ?? "", q.category, q.subcategory, q.question, q.explanation];
  if (q.type === "true_false") {
    for (const stmt of q.statements) {
      parts.push(stmt.text, stmt.explanation ?? "");
    }
  } else {
    parts.push(...q.options);
  }
  return parts.join(" ").toLowerCase();
}

function getCompactStemPreview(raw: string): string {
  const withoutFences = raw
    .replace(/```mermaid[\s\S]*?```/gi, "[Sơ đồ Mermaid]")
    .replace(/```svg[\s\S]*?```/gi, "[Hình vẽ SVG]")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "[Hình vẽ SVG]");
  const firstNonEmpty =
    withoutFences
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && !line.startsWith("|")) ?? raw;
  return firstNonEmpty.length > 140 ? `${firstNonEmpty.slice(0, 140)}…` : firstNonEmpty;
}

export default function QuestionPicker({
  bankQuestions,
  selectedQuestions,
  onToggleQuestion,
  onAddQuestions,
  onRemoveQuestion,
  onMoveQuestion,
  onClearSelected,
}: QuestionPickerProps) {
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [category, setCategory] = useState<string>("ALL");
  const [subcategory, setSubcategory] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [randomCountText, setRandomCountText] = useState<string>("10");
  const [showAllMatches, setShowAllMatches] = useState<boolean>(false);

  const selectedIdSet = useMemo(
    () => new Set<QuestionId>(selectedQuestions.map((item) => item.id)),
    [selectedQuestions]
  );

  const summary = useMemo(
    () => summarizeSelectedQuestions(selectedQuestions),
    [selectedQuestions]
  );

  const { subjects, hasUnassignedSubject } = useMemo(() => {
    const set = new Set<string>();
    let unassigned = false;
    for (const item of bankQuestions) {
      const subj = item.question.subject?.trim();
      if (subj) set.add(subj);
      else unassigned = true;
    }
    return {
      subjects: Array.from(set).sort((a, b) => a.localeCompare(b, "vi")),
      hasUnassignedSubject: unassigned,
    };
  }, [bankQuestions]);

  const matchesSubject = useMemo(() => {
    return (item: ParsedQuestion) => {
      if (subjectFilter === "ALL") return true;
      const subj = item.question.subject?.trim() ?? "";
      if (subjectFilter === UNASSIGNED_SUBJECT) return subj.length === 0;
      return subj === subjectFilter;
    };
  }, [subjectFilter]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of bankQuestions) {
      if (!matchesSubject(item)) continue;
      set.add(item.question.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [bankQuestions, matchesSubject]);

  const subcategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of bankQuestions) {
      if (!matchesSubject(item)) continue;
      if (category !== "ALL" && item.question.category !== category) continue;
      set.add(item.question.subcategory);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [bankQuestions, matchesSubject, category]);

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bankQuestions.filter((item) => {
      if (!matchesSubject(item)) return false;
      if (typeFilter !== "ALL" && item.question.type !== typeFilter) return false;
      if (category !== "ALL" && item.question.category !== category) return false;
      if (subcategory !== "ALL" && item.question.subcategory !== subcategory) return false;
      if (!query) return true;
      return getSearchableText(item.question).includes(query);
    });
  }, [bankQuestions, matchesSubject, typeFilter, category, subcategory, search]);

  const unselectedFilteredCount = useMemo(
    () => filteredQuestions.filter((item) => !selectedIdSet.has(item.id)).length,
    [filteredQuestions, selectedIdSet]
  );

  const visibleQuestions = showAllMatches
    ? filteredQuestions
    : filteredQuestions.slice(0, INITIAL_VISIBLE_COUNT);

  function handleSubjectChange(nextSubject: string) {
    setSubjectFilter(nextSubject);
    setCategory("ALL");
    setSubcategory("ALL");
    setShowAllMatches(false);
  }

  function handleCategoryChange(nextCategory: string) {
    setCategory(nextCategory);
    setSubcategory("ALL");
    setShowAllMatches(false);
  }

  function handleAddRandom() {
    const count = Number.parseInt(randomCountText, 10);
    if (Number.isNaN(count) || count <= 0) return;
    const picked = pickRandomQuestions(filteredQuestions, count, selectedIdSet);
    if (picked.length > 0) {
      onAddQuestions(picked);
    }
  }

  function handleAddAllFiltered() {
    const toAdd = filteredQuestions.filter((item) => !selectedIdSet.has(item.id));
    if (toAdd.length > 0) {
      onAddQuestions(toAdd);
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-[Fraunces] text-lg font-semibold text-[color:var(--ink)]">
            2. Chọn câu hỏi
          </h2>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Lọc ngân hàng <code className="font-mono">exercise/**/*.json</code> theo môn học, dạng
            câu hỏi, chủ đề hoặc từ khóa; xem trước trực tiếp LaTeX, bảng, SVG và sơ đồ Mermaid.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Pill className="font-medium text-[color:var(--ink)]">
            <span>{summary.totalQuestions} câu đã chọn</span>
          </Pill>
          <Pill>
            <span>Tổng {formatPoints(summary.totalPoints)} điểm</span>
          </Pill>
        </div>
      </div>

      {summary.totalQuestions > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[color:var(--muted)]">
          <span>Cơ cấu đề:</span>
          {summary.byType.mcq > 0 && (
            <span className="rounded bg-black/5 px-2 py-0.5 dark:bg-white/10">
              Trắc nghiệm: <strong className="text-[color:var(--ink)]">{summary.byType.mcq}</strong>
            </span>
          )}
          {summary.byType.multi_select > 0 && (
            <span className="rounded bg-black/5 px-2 py-0.5 dark:bg-white/10">
              Chọn nhiều:{" "}
              <strong className="text-[color:var(--ink)]">{summary.byType.multi_select}</strong>
            </span>
          )}
          {summary.byType.true_false > 0 && (
            <span className="rounded bg-black/5 px-2 py-0.5 dark:bg-white/10">
              Đúng / Sai:{" "}
              <strong className="text-[color:var(--ink)]">{summary.byType.true_false}</strong>
            </span>
          )}
        </div>
      )}

      {/* 5 Cascading Filters */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="teacher-filter-subject"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Môn học
          </label>
          <select
            id="teacher-filter-subject"
            value={subjectFilter}
            onChange={(event) => handleSubjectChange(event.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Tất cả môn học ({bankQuestions.length})</option>
            {subjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
            {hasUnassignedSubject && <option value={UNASSIGNED_SUBJECT}>Chưa phân môn</option>}
          </select>
        </div>

        <div>
          <label
            htmlFor="teacher-filter-type"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Dạng câu hỏi
          </label>
          <select
            id="teacher-filter-type"
            value={typeFilter}
            onChange={(event) => {
              setTypeFilter(event.target.value as TypeFilter);
              setShowAllMatches(false);
            }}
            className={SELECT_CLASS}
          >
            <option value="ALL">Tất cả dạng</option>
            <option value="mcq">Trắc nghiệm (1 đáp án)</option>
            <option value="multi_select">Chọn nhiều đáp án</option>
            <option value="true_false">Đúng / Sai</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="teacher-filter-category"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Chủ đề
          </label>
          <select
            id="teacher-filter-category"
            value={category}
            onChange={(event) => handleCategoryChange(event.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Tất cả chủ đề</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="teacher-filter-subcategory"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Chủ đề con
          </label>
          <select
            id="teacher-filter-subcategory"
            value={subcategory}
            onChange={(event) => {
              setSubcategory(event.target.value);
              setShowAllMatches(false);
            }}
            className={SELECT_CLASS}
          >
            <option value="ALL">Tất cả chủ đề con</option>
            {subcategories.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="teacher-filter-search"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Tìm kiếm
          </label>
          <div className="relative mt-1.5">
            <Search
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--muted)]"
            />
            <input
              id="teacher-filter-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setShowAllMatches(false);
              }}
              placeholder="Nội dung, đáp án..."
              className="w-full rounded-xl bg-white/80 py-2 pl-9 pr-3 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] placeholder:text-[color:var(--muted)]/70 focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/5"
            />
          </div>
        </div>
      </div>

      {/* Bulk actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/[0.03] px-3.5 py-2.5 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="teacher-random-count" className="text-xs text-[color:var(--muted)]">
            Chọn ngẫu nhiên:
          </label>
          <input
            id="teacher-random-count"
            type="number"
            min={1}
            max={200}
            value={randomCountText}
            onChange={(event) => setRandomCountText(event.target.value)}
            className="w-16 rounded-lg bg-white/80 px-2 py-1 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/10"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddRandom}
            disabled={unselectedFilteredCount === 0}
            className="px-3 py-1.5 text-xs disabled:opacity-50"
          >
            <Shuffle size={14} aria-hidden="true" />
            <span>Thêm ngẫu nhiên</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddAllFiltered}
            disabled={unselectedFilteredCount === 0}
            className="px-3 py-1.5 text-xs disabled:opacity-50"
          >
            <Plus size={14} aria-hidden="true" />
            <span>Thêm tất cả đang lọc ({unselectedFilteredCount})</span>
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          onClick={onClearSelected}
          disabled={selectedQuestions.length === 0}
          className="px-2.5 py-1.5 text-xs text-[color:var(--accent-2)] disabled:opacity-40"
        >
          <Trash2 size={14} aria-hidden="true" />
          <span>Xóa toàn bộ đã chọn</span>
        </Button>
      </div>

      {/* Two-pane Bank & Selected */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <div className="mb-2 flex items-center justify-between text-xs text-[color:var(--muted)]">
            <span>Câu hỏi phù hợp: {filteredQuestions.length}</span>
            {filteredQuestions.length > visibleQuestions.length && (
              <span>
                Đang hiển thị {visibleQuestions.length} / {filteredQuestions.length}
              </span>
            )}
          </div>

          {filteredQuestions.length === 0 ? (
            <div
              role="status"
              className="rounded-xl border border-dashed border-[color:var(--border)] p-6 text-center text-sm text-[color:var(--muted)]"
            >
              Không tìm thấy câu hỏi nào phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
              {visibleQuestions.map((item) => (
                <BankQuestionCard
                  key={item.id}
                  item={item}
                  isSelected={selectedIdSet.has(item.id)}
                  onToggle={onToggleQuestion}
                />
              ))}

              {!showAllMatches && filteredQuestions.length > INITIAL_VISIBLE_COUNT && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowAllMatches(true)}
                  className="w-full py-2 text-xs"
                >
                  Hiển thị tất cả {filteredQuestions.length} câu phù hợp
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Selected ordered list */}
        <div className="min-w-0 lg:col-span-5">
          <div className="mb-2 flex items-center justify-between text-xs text-[color:var(--muted)]">
            <span>Thứ tự câu đã chọn ({selectedQuestions.length})</span>
            <span>Tổng {formatPoints(summary.totalPoints)} điểm</span>
          </div>

          {selectedQuestions.length === 0 ? (
            <div
              role="status"
              className="rounded-xl border border-dashed border-[color:var(--border)] p-6 text-center text-sm text-[color:var(--muted)]"
            >
              Chưa chọn câu hỏi nào. Nhấn <strong className="font-medium text-[color:var(--ink)]">Thêm</strong> ở danh sách bên trái hoặc dùng{" "}
              <strong className="font-medium text-[color:var(--ink)]">Thêm ngẫu nhiên</strong>.
            </div>
          ) : (
            <ol className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
              {selectedQuestions.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 rounded-xl bg-white/60 p-2.5 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]"
                >
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-black/5 text-xs font-semibold text-[color:var(--ink)] dark:bg-white/10">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-xs font-medium text-[color:var(--ink)]">
                      <RichContent
                        content={getCompactStemPreview(item.question.question)}
                        inline
                        className="text-current"
                      />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[color:var(--muted)]">
                      <span>{getQuestionTypeShort(item.question.type)}</span>
                      <span>·</span>
                      <span>{formatPoints(getQuestionPoints(item.question))} điểm</span>
                      {item.question.subject && (
                        <>
                          <span>·</span>
                          <span>{item.question.subject}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onMoveQuestion(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Đưa câu ${idx + 1} lên`}
                      className="rounded p-1 text-[color:var(--muted)] hover:bg-black/5 hover:text-[color:var(--ink)] disabled:opacity-30 dark:hover:bg-white/10"
                    >
                      <ArrowUp size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveQuestion(idx, 1)}
                      disabled={idx === selectedQuestions.length - 1}
                      aria-label={`Đưa câu ${idx + 1} xuống`}
                      className="rounded p-1 text-[color:var(--muted)] hover:bg-black/5 hover:text-[color:var(--ink)] disabled:opacity-30 dark:hover:bg-white/10"
                    >
                      <ArrowDown size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveQuestion(item.id)}
                      aria-label={`Xóa câu ${idx + 1}`}
                      className="rounded p-1 text-[color:var(--muted)] hover:bg-black/5 hover:text-[color:var(--accent-2)] dark:hover:bg-white/10"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Card>
  );
}
