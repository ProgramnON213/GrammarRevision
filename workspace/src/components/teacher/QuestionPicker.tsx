import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import type { ParsedQuestion, QuestionId } from "@/types/grammar";
import { pickRandomQuestions } from "@/utils/teacherBuilder";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { cn } from "@/lib/utils";

type QuestionPickerProps = {
  bankQuestions: readonly ParsedQuestion[];
  selectedQuestions: readonly ParsedQuestion[];
  onToggleQuestion: (item: ParsedQuestion) => void;
  onAddQuestions: (items: readonly ParsedQuestion[]) => void;
  onRemoveQuestion: (id: QuestionId) => void;
  onMoveQuestion: (index: number, direction: -1 | 1) => void;
  onClearSelected: () => void;
};

const INITIAL_VISIBLE_COUNT = 60;

function getAnswerSummary(q: ParsedQuestion["question"]): string {
  if (q.type === "mcq") return q.correctAnswer;
  if (q.type === "multi_select") return q.correctAnswers.join(", ");
  return q.statements.map((s) => `${s.id.toUpperCase()}:${s.correct ? "Đ" : "S"}`).join(" ");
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
  const [category, setCategory] = useState<string>("ALL");
  const [subcategory, setSubcategory] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [randomCountText, setRandomCountText] = useState<string>("10");
  const [showAllMatches, setShowAllMatches] = useState<boolean>(false);

  const selectedIdSet = useMemo(
    () => new Set<QuestionId>(selectedQuestions.map((item) => item.id)),
    [selectedQuestions]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of bankQuestions) set.add(item.question.category);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bankQuestions]);

  const subcategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of bankQuestions) {
      if (category !== "ALL" && item.question.category !== category) continue;
      set.add(item.question.subcategory);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bankQuestions, category]);

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bankQuestions.filter((item) => {
      if (category !== "ALL" && item.question.category !== category) return false;
      if (subcategory !== "ALL" && item.question.subcategory !== subcategory) return false;
      if (!query) return true;
      return (
        item.question.question.toLowerCase().includes(query) ||
        getAnswerSummary(item.question).toLowerCase().includes(query) ||
        item.question.category.toLowerCase().includes(query) ||
        item.question.subcategory.toLowerCase().includes(query)
      );
    });
  }, [bankQuestions, category, subcategory, search]);

  const unselectedFilteredCount = useMemo(
    () => filteredQuestions.filter((item) => !selectedIdSet.has(item.id)).length,
    [filteredQuestions, selectedIdSet]
  );

  const visibleQuestions = showAllMatches
    ? filteredQuestions
    : filteredQuestions.slice(0, INITIAL_VISIBLE_COUNT);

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
            2. Select questions
          </h2>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Filter the local <code className="font-mono">exercise/*.json</code> bank, hand-pick
            items, or add a random sample.
          </p>
        </div>
        <Pill>
          <span>{selectedQuestions.length} selected</span>
        </Pill>
      </div>

      {/* Filters */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="teacher-filter-category"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Category
          </label>
          <select
            id="teacher-filter-category"
            value={category}
            onChange={(event) => handleCategoryChange(event.target.value)}
            className="mt-1.5 w-full rounded-xl bg-white/80 px-3 py-2 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-[#191816]"
          >
            <option value="ALL">All categories ({bankQuestions.length})</option>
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
            Subcategory
          </label>
          <select
            id="teacher-filter-subcategory"
            value={subcategory}
            onChange={(event) => {
              setSubcategory(event.target.value);
              setShowAllMatches(false);
            }}
            className="mt-1.5 w-full rounded-xl bg-white/80 px-3 py-2 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-[#191816]"
          >
            <option value="ALL">All subcategories</option>
            {subcategories.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="teacher-filter-search"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Search text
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
              placeholder="Search question or answer..."
              className="w-full rounded-xl bg-white/80 py-2 pl-9 pr-3 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] placeholder:text-[color:var(--muted)]/70 focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/5"
            />
          </div>
        </div>
      </div>

      {/* Bulk actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/[0.03] px-3.5 py-2.5 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="teacher-random-count" className="text-xs text-[color:var(--muted)]">
            Random sample:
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
            <span>Add random</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddAllFiltered}
            disabled={unselectedFilteredCount === 0}
            className="px-3 py-1.5 text-xs disabled:opacity-50"
          >
            <Plus size={14} aria-hidden="true" />
            <span>Add all filtered ({unselectedFilteredCount})</span>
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
          <span>Clear selected</span>
        </Button>
      </div>

      {/* Two-pane Bank & Selected */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-2 flex items-center justify-between text-xs text-[color:var(--muted)]">
            <span>Matching bank questions: {filteredQuestions.length}</span>
            {filteredQuestions.length > visibleQuestions.length && (
              <span>
                Showing {visibleQuestions.length} of {filteredQuestions.length}
              </span>
            )}
          </div>

          {filteredQuestions.length === 0 ? (
            <div
              role="status"
              className="rounded-xl border border-dashed border-[color:var(--border)] p-6 text-center text-sm text-[color:var(--muted)]"
            >
              No questions match your current filters.
            </div>
          ) : (
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {visibleQuestions.map((item) => {
                const isSelected = selectedIdSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleQuestion(item)}
                    aria-pressed={isSelected}
                    className={cn(
                      "w-full rounded-xl p-3 text-left transition ring-1",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]",
                      isSelected
                        ? "bg-[color:var(--accent)]/10 ring-[color:var(--accent)]"
                        : "bg-white/60 ring-[color:var(--border)] hover:bg-white/90 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[color:var(--muted)]">
                          <span className="rounded bg-black/5 px-1.5 py-0.5 font-medium dark:bg-white/10">
                            {item.question.category}
                          </span>
                          <span>{item.question.subcategory}</span>
                        </div>
                        <p className="mt-1.5 text-sm text-[color:var(--ink)]">
                          {item.question.question}
                        </p>
                        <p className="mt-1 text-xs text-[color:var(--muted)]">
                          Answer:{" "}
                          <span className="font-medium text-[color:var(--ink)]">
                            {getAnswerSummary(item.question)}
                          </span>
                        </p>
                      </div>

                      <span
                        className={cn(
                          "mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                          isSelected
                            ? "bg-[color:var(--accent)] text-white dark:text-[color:var(--paper)]"
                            : "bg-black/5 text-[color:var(--ink)] dark:bg-white/10"
                        )}
                      >
                        {isSelected ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus size={12} aria-hidden="true" />
                            <span>Add</span>
                          </>
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}

              {!showAllMatches && filteredQuestions.length > INITIAL_VISIBLE_COUNT && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowAllMatches(true)}
                  className="w-full py-2 text-xs"
                >
                  Show all {filteredQuestions.length} matching questions
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Selected ordered list */}
        <div className="lg:col-span-5">
          <div className="mb-2 flex items-center justify-between text-xs text-[color:var(--muted)]">
            <span>Selected order ({selectedQuestions.length})</span>
            <span>Used when shuffle is off</span>
          </div>

          {selectedQuestions.length === 0 ? (
            <div
              role="status"
              className="rounded-xl border border-dashed border-[color:var(--border)] p-6 text-center text-sm text-[color:var(--muted)]"
            >
              No questions selected yet. Click questions on the left or use{" "}
              <strong className="font-medium text-[color:var(--ink)]">Add random</strong>.
            </div>
          ) : (
            <ol className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {selectedQuestions.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 rounded-xl bg-white/60 p-2.5 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]"
                >
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-black/5 text-xs font-semibold text-[color:var(--ink)] dark:bg-white/10">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-medium text-[color:var(--ink)]">
                      {item.question.question}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[color:var(--muted)]">
                      {item.question.subcategory} · Ans: {getAnswerSummary(item.question)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onMoveQuestion(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move question ${idx + 1} up`}
                      className="rounded p-1 text-[color:var(--muted)] hover:bg-black/5 hover:text-[color:var(--ink)] disabled:opacity-30 dark:hover:bg-white/10"
                    >
                      <ArrowUp size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveQuestion(idx, 1)}
                      disabled={idx === selectedQuestions.length - 1}
                      aria-label={`Move question ${idx + 1} down`}
                      className="rounded p-1 text-[color:var(--muted)] hover:bg-black/5 hover:text-[color:var(--ink)] disabled:opacity-30 dark:hover:bg-white/10"
                    >
                      <ArrowDown size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveQuestion(item.id)}
                      aria-label={`Remove question ${idx + 1}`}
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
