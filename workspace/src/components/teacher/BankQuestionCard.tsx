import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Plus } from "lucide-react";
import type { ParsedQuestion } from "@/types/grammar";
import { getQuestionPoints, getQuestionTypeLabel } from "@/utils/questionValidation";
import { formatPoints } from "@/utils/examSession";
import { RichContent } from "@/components/rich/RichContent";
import { cn } from "@/lib/utils";

type BankQuestionCardProps = {
  item: ParsedQuestion;
  isSelected: boolean;
  onToggle: (item: ParsedQuestion) => void;
};

export default function BankQuestionCard({
  item,
  isSelected,
  onToggle,
}: BankQuestionCardProps) {
  const [expanded, setExpanded] = useState(false);
  const q = item.question;
  const points = getQuestionPoints(q);

  return (
    <article
      className={cn(
        "rounded-xl border p-3.5 transition-colors",
        isSelected
          ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]"
          : "border-[color:var(--border)] bg-[color:var(--card)] hover:border-[color:var(--accent-border)]"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[color:var(--muted)]">
            {q.subject && (
              <span className="rounded border border-[color:var(--border)] bg-[color:var(--subtle)] px-1.5 py-0.5 font-semibold text-[color:var(--ink)]">
                {q.subject}
              </span>
            )}
            <span className="rounded border border-[color:var(--accent-border)] bg-[color:var(--accent-soft)] px-1.5 py-0.5 font-medium text-[color:var(--ink)]">
              {getQuestionTypeLabel(q.type, "short")}
            </span>
            <span className="rounded border border-[color:var(--border)] bg-[color:var(--subtle)] px-1.5 py-0.5 font-medium text-[color:var(--ink)]">
              {q.category}
            </span>
            <span>{q.subcategory}</span>
            <span className="rounded border border-[color:var(--border)] bg-[color:var(--subtle)] px-1.5 py-0.5 font-mono font-medium tabular-nums text-[color:var(--ink)]">
              {formatPoints(points)} điểm
            </span>
          </div>

          <div className="mt-2">
            <RichContent
              content={q.question}
              className="text-sm leading-relaxed text-[color:var(--ink)]"
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[color:var(--muted)]">
            <span className="font-medium">Đáp án:</span>
            {q.type === "mcq" && (
              <RichContent
                content={q.correctAnswer}
                inline
                className="font-medium text-[color:var(--ok)]"
              />
            )}
            {q.type === "multi_select" && (
              <span className="inline-flex flex-wrap items-center gap-1">
                {q.correctAnswers.map((ans, idx) => (
                  <span
                    key={`${item.id}-ans-${idx}`}
                    className="rounded border border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] px-1.5 py-0.5 font-medium text-[color:var(--ok)]"
                  >
                    <RichContent content={ans} inline className="text-current" />
                  </span>
                ))}
              </span>
            )}
            {q.type === "true_false" && (
              <span className="font-medium text-[color:var(--ok)]">
                {q.statements.map((s) => `${s.id}) ${s.correct ? "Đúng" : "Sai"}`).join(" · ")}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={() => onToggle(item)}
            aria-pressed={isSelected}
            className={cn(
              "inline-flex min-h-[28px] items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]",
              isSelected
                ? "bg-[color:var(--accent)] text-[color:var(--accent-fg)] hover:opacity-90"
                : "border border-[color:var(--border)] bg-[color:var(--subtle)] text-[color:var(--ink)] hover:border-[color:var(--accent-border)]"
            )}
          >
            {isSelected ? (
              <>
                <Check size={12} aria-hidden="true" />
                <span>Đã thêm</span>
              </>
            ) : (
              <>
                <Plus size={12} aria-hidden="true" />
                <span>Thêm</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[color:var(--muted)] transition-colors hover:bg-[color:var(--subtle)] hover:text-[color:var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]"
          >
            <span>{expanded ? "Thu gọn" : "Xem chi tiết"}</span>
            {expanded ? (
              <ChevronUp size={12} aria-hidden="true" />
            ) : (
              <ChevronDown size={12} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2.5 border-t border-[color:var(--border)] pt-3 text-xs">
          {q.type !== "true_false" ? (
            <ul className="space-y-1.5">
              {q.options.map((opt, idx) => {
                const isCorrect =
                  q.type === "mcq"
                    ? opt === q.correctAnswer
                    : q.correctAnswers.includes(opt);
                return (
                  <li
                    key={`${item.id}-opt-${idx}`}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-2.5 py-1.5",
                      isCorrect
                        ? "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] text-[color:var(--ok)]"
                        : "border-[color:var(--border)] bg-[color:var(--subtle)] text-[color:var(--ink)]"
                    )}
                  >
                    <span className="font-mono font-semibold">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <RichContent content={opt} inline className="min-w-0 flex-1 text-current" />
                    {isCorrect && <span className="shrink-0 font-semibold">✓ Đúng</span>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="space-y-1.5">
              {q.statements.map((stmt) => (
                <li
                  key={`${item.id}-stmt-${stmt.id}`}
                  className="rounded-lg border border-[color:var(--border)] bg-[color:var(--subtle)] px-2.5 py-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-1.5">
                      <span className="font-mono font-semibold text-[color:var(--muted)]">
                        {stmt.id})
                      </span>
                      <RichContent
                        content={stmt.text}
                        inline
                        className="min-w-0 flex-1 text-[color:var(--ink)]"
                      />
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded border px-1.5 py-0.5 font-semibold",
                        stmt.correct
                          ? "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] text-[color:var(--ok)]"
                          : "border-[color:var(--bad-border)] bg-[color:var(--bad-soft)] text-[color:var(--bad)]"
                      )}
                    >
                      {stmt.correct ? "Đúng" : "Sai"}
                    </span>
                  </div>
                  {stmt.explanation && (
                    <div className="mt-1 text-[11px] text-[color:var(--muted)]">
                      <RichContent content={stmt.explanation} inline className="text-current" />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="rounded-lg border border-[color:var(--border)] bg-[color:var(--subtle)] px-3 py-2 text-[color:var(--muted)]">
            <span className="font-semibold text-[color:var(--ink)]">Giải thích: </span>
            <RichContent content={q.explanation} className="mt-0.5 text-current" />
          </div>
        </div>
      )}
    </article>
  );
}
