import { Check } from "lucide-react";
import type { Question, QuestionId } from "@/types/grammar";
import { getTrueFalseAnsweredCount, type StudentAnswer } from "@/utils/examSession";
import { cn } from "@/lib/utils";
import { RichContent } from "@/components/rich/RichContent";

const OPTION_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];

type QuestionAnswerInputProps = {
  questionId: QuestionId;
  questionNumber: number;
  question: Question;
  options: readonly string[];
  answer: StudentAnswer | undefined;
  onSelectMcq: (option: string) => void;
  onToggleMultiSelect: (option: string) => void;
  onSetTrueFalse: (statementId: string, value: boolean) => void;
};

export default function QuestionAnswerInput({
  questionId,
  questionNumber,
  question,
  options,
  answer,
  onSelectMcq,
  onToggleMultiSelect,
  onSetTrueFalse,
}: QuestionAnswerInputProps) {
  if (question.type === "mcq") {
    const selected = answer?.type === "mcq" ? answer.selected : null;

    return (
      <div
        role="radiogroup"
        aria-label={`Các phương án cho câu ${questionNumber}`}
        className="mt-5 space-y-2.5"
      >
        {options.map((option, optIdx) => {
          const isSelected = selected === option;
          const badge = OPTION_LABELS[optIdx] ?? String(optIdx + 1);

          return (
            <button
              key={`${questionId}-${optIdx}`}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectMcq(option)}
              className={cn(
                "flex w-full items-center gap-3.5 rounded-xl px-4 py-3.5 text-left text-sm transition",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]",
                isSelected
                  ? "bg-[color:var(--ink)] text-[color:var(--paper)] shadow-[0_10px_24px_rgba(20,18,16,0.16)]"
                  : "bg-white/60 text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-black/[0.04] dark:bg-white/5 dark:hover:bg-white/10"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold",
                  isSelected
                    ? "bg-[color:var(--paper)]/15 text-[color:var(--paper)]"
                    : "bg-black/5 text-[color:var(--muted)] dark:bg-white/10"
                )}
              >
                {badge}
              </span>
              <RichContent
                content={option}
                inline
                className="min-w-0 flex-1 leading-snug text-current"
              />
            </button>
          );
        })}
      </div>
    );
  }

  if (question.type === "multi_select") {
    const selectedList = answer?.type === "multi_select" ? answer.selected : [];
    const selectedSet = new Set(selectedList);

    return (
      <div className="mt-5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[color:var(--muted)]">
          <span>Chọn tất cả các đáp án đúng</span>
          {selectedList.length > 0 && (
            <span className="font-medium text-[color:var(--ink)]">
              Đã chọn {selectedList.length} đáp án
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label={`Chọn nhiều đáp án cho câu ${questionNumber}`}
          className="space-y-2.5"
        >
          {options.map((option, optIdx) => {
            const isSelected = selectedSet.has(option);
            const badge = OPTION_LABELS[optIdx] ?? String(optIdx + 1);

            return (
              <button
                key={`${questionId}-${optIdx}`}
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                onClick={() => onToggleMultiSelect(option)}
                className={cn(
                  "flex w-full items-center gap-3.5 rounded-xl px-4 py-3.5 text-left text-sm transition",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]",
                  isSelected
                    ? "bg-[color:var(--ink)] text-[color:var(--paper)] shadow-[0_10px_24px_rgba(20,18,16,0.16)]"
                    : "bg-white/60 text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-black/[0.04] dark:bg-white/5 dark:hover:bg-white/10"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded border transition",
                    isSelected
                      ? "border-[color:var(--paper)] bg-[color:var(--paper)] text-[color:var(--ink)]"
                      : "border-[color:var(--muted)]/50 bg-transparent"
                  )}
                >
                  {isSelected && <Check size={13} strokeWidth={3} />}
                </span>
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold",
                    isSelected
                      ? "bg-[color:var(--paper)]/15 text-[color:var(--paper)]"
                      : "bg-black/5 text-[color:var(--muted)] dark:bg-white/10"
                  )}
                >
                  {badge}
                </span>
                <RichContent
                  content={option}
                  inline
                  className="min-w-0 flex-1 leading-snug text-current"
                />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Vietnamese Đúng / Sai (true_false)
  const responses = answer?.type === "true_false" ? answer.responses : {};
  const answeredStatements = getTrueFalseAnsweredCount(question, answer);

  return (
    <div className="mt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[color:var(--muted)]">
        <span>Chọn Đúng hoặc Sai cho từng mệnh đề</span>
        <span className="font-medium text-[color:var(--ink)]">
          Đã chọn {answeredStatements} / {question.statements.length} ý
        </span>
      </div>

      <div className="space-y-2.5">
        {question.statements.map((stmt) => {
          const val = responses[stmt.id];
          const isTrue = val === true;
          const isFalse = val === false;

          return (
            <div
              key={`${questionId}-${stmt.id}`}
              className="flex flex-col gap-3 rounded-xl bg-white/60 p-3.5 ring-1 ring-[color:var(--border)] dark:bg-white/5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-black/5 text-xs font-semibold text-[color:var(--muted)] dark:bg-white/10">
                  {stmt.id})
                </span>
                <RichContent
                  content={stmt.text}
                  inline
                  className="min-w-0 flex-1 text-sm leading-relaxed text-[color:var(--ink)]"
                />
              </div>

              <div
                role="radiogroup"
                aria-label={`Mệnh đề ${stmt.id}`}
                className="flex shrink-0 items-center gap-2 self-end sm:self-center"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={isTrue}
                  aria-label={`Mệnh đề ${stmt.id}: Đúng`}
                  onClick={() => onSetTrueFalse(stmt.id, true)}
                  className={cn(
                    "min-w-[68px] rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]",
                    isTrue
                      ? "bg-[color:var(--ink)] text-[color:var(--paper)] shadow-sm"
                      : "bg-black/[0.04] text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-black/[0.08] dark:bg-white/5 dark:hover:bg-white/10"
                  )}
                >
                  Đúng
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isFalse}
                  aria-label={`Mệnh đề ${stmt.id}: Sai`}
                  onClick={() => onSetTrueFalse(stmt.id, false)}
                  className={cn(
                    "min-w-[68px] rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]",
                    isFalse
                      ? "bg-[color:var(--ink)] text-[color:var(--paper)] shadow-sm"
                      : "bg-black/[0.04] text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-black/[0.08] dark:bg-white/5 dark:hover:bg-white/10"
                  )}
                >
                  Sai
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
