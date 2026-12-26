import { Check, X } from "lucide-react";
import type { Question, QuestionId } from "@/types/grammar";
import { getTrueFalseAnsweredCount, type StudentAnswer } from "@/utils/examSession";
import { cn } from "@/lib/utils";
import { RichContent } from "@/components/rich/RichContent";

const OPTION_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
const OPTION_BUTTON_BASE =
  "flex min-h-[48px] w-full items-center gap-3.5 rounded-xl px-4 py-3 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]";
const OPTION_BUTTON_SELECTED =
  "border-[1.5px] border-[color:var(--accent)] bg-[color:var(--accent-soft)] text-[color:var(--ink)]";
const OPTION_BUTTON_IDLE =
  "border border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)] hover:bg-[color:var(--subtle)]";
const OPTION_BADGE_BASE =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold tabular-nums";
const OPTION_BADGE_SELECTED = "bg-[color:var(--accent)] text-[color:var(--accent-fg)]";
const OPTION_BADGE_IDLE = "bg-[color:var(--subtle)] text-[color:var(--muted)]";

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
                OPTION_BUTTON_BASE,
                isSelected ? OPTION_BUTTON_SELECTED : OPTION_BUTTON_IDLE
              )}
            >
              <span
                className={cn(
                  OPTION_BADGE_BASE,
                  isSelected ? OPTION_BADGE_SELECTED : OPTION_BADGE_IDLE
                )}
              >
                {badge}
              </span>
              <RichContent
                content={option}
                inline
                className="min-w-0 flex-1 font-medium leading-snug text-current"
              />
              {optIdx < 9 && (
                <kbd
                  aria-hidden="true"
                  className="hidden sm:inline-flex items-center justify-center rounded border border-[color:var(--border)] bg-[color:var(--subtle)] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[color:var(--muted)]"
                >
                  {optIdx + 1}
                </kbd>
              )}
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
            <span className="font-semibold tabular-nums text-[color:var(--ink)]">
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
                  OPTION_BUTTON_BASE,
                  isSelected ? OPTION_BUTTON_SELECTED : OPTION_BUTTON_IDLE
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                    isSelected
                      ? "border-[color:var(--accent)] bg-[color:var(--accent)] text-[color:var(--accent-fg)]"
                      : "border-[color:var(--muted)] bg-transparent"
                  )}
                >
                  {isSelected && <Check size={13} strokeWidth={3} />}
                </span>
                <span
                  className={cn(
                    OPTION_BADGE_BASE,
                    isSelected ? OPTION_BADGE_SELECTED : OPTION_BADGE_IDLE
                  )}
                >
                  {badge}
                </span>
                <RichContent
                  content={option}
                  inline
                  className="min-w-0 flex-1 font-medium leading-snug text-current"
                />
                {optIdx < 9 && (
                  <kbd
                    aria-hidden="true"
                    className="hidden sm:inline-flex items-center justify-center rounded border border-[color:var(--border)] bg-[color:var(--subtle)] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[color:var(--muted)]"
                  >
                    {optIdx + 1}
                  </kbd>
                )}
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
        <span className="font-mono font-semibold tabular-nums text-[color:var(--ink)]">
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
              className={cn(
                "flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-4",
                isTrue && "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)]",
                isFalse && "border-[color:var(--bad-border)] bg-[color:var(--bad-soft)]",
                !isTrue && !isFalse && "border-[color:var(--border)] bg-[color:var(--card)]"
              )}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[color:var(--subtle)] font-mono text-xs font-semibold text-[color:var(--muted)]">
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
                    "inline-flex min-h-[38px] min-w-[76px] items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]",
                    isTrue
                      ? "border-[color:var(--ok-solid)] bg-[color:var(--ok-solid)] text-[color:var(--ok-fg)]"
                      : "border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)] hover:bg-[color:var(--subtle)]"
                  )}
                >
                  {isTrue && <Check size={13} aria-hidden="true" />}
                  <span>Đúng</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isFalse}
                  aria-label={`Mệnh đề ${stmt.id}: Sai`}
                  onClick={() => onSetTrueFalse(stmt.id, false)}
                  className={cn(
                    "inline-flex min-h-[38px] min-w-[76px] items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]",
                    isFalse
                      ? "border-[color:var(--bad-solid)] bg-[color:var(--bad-solid)] text-[color:var(--bad-fg)]"
                      : "border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)] hover:bg-[color:var(--subtle)]"
                  )}
                >
                  {isFalse && <X size={13} aria-hidden="true" />}
                  <span>Sai</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
