import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Plus } from "lucide-react";
import type { ParsedQuestion, QuestionType } from "@/types/grammar";
import { getQuestionPoints } from "@/utils/questionValidation";
import { formatPoints } from "@/utils/examSession";
import { RichContent } from "@/components/rich/RichContent";
import { cn } from "@/lib/utils";

type BankQuestionCardProps = {
  item: ParsedQuestion;
  isSelected: boolean;
  onToggle: (item: ParsedQuestion) => void;
};

function getQuestionTypeBadge(type: QuestionType): string {
  switch (type) {
    case "mcq":
      return "Trắc nghiệm";
    case "multi_select":
      return "Chọn nhiều";
    case "true_false":
      return "Đúng / Sai";
  }
}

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
        "rounded-xl p-3.5 transition ring-1",
        isSelected
          ? "bg-[color:var(--accent)]/10 ring-[color:var(--accent)]"
          : "bg-white/60 ring-[color:var(--border)] hover:bg-white/85 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[color:var(--muted)]">
            {q.subject && (
              <span className="rounded bg-[color:var(--ink)]/10 px-1.5 py-0.5 font-semibold text-[color:var(--ink)]">
                {q.subject}
              </span>
            )}
            <span className="rounded bg-[color:var(--accent)]/15 px-1.5 py-0.5 font-medium text-[color:var(--accent)]">
              {getQuestionTypeBadge(q.type)}
            </span>
            <span className="rounded bg-black/5 px-1.5 py-0.5 font-medium dark:bg-white/10">
              {q.category}
            </span>
            <span>{q.subcategory}</span>
            <span className="rounded bg-black/5 px-1.5 py-0.5 font-medium text-[color:var(--ink)] dark:bg-white/10">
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
                className="font-medium text-emerald-700 dark:text-emerald-400"
              />
            )}
            {q.type === "multi_select" && (
              <span className="inline-flex flex-wrap items-center gap-1">
                {q.correctAnswers.map((ans, idx) => (
                  <span
                    key={`${item.id}-ans-${idx}`}
                    className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-400"
                  >
                    <RichContent content={ans} inline className="text-current" />
                  </span>
                ))}
              </span>
            )}
            {q.type === "true_false" && (
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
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
              "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]",
              isSelected
                ? "bg-[color:var(--accent)] text-white dark:text-[color:var(--paper)]"
                : "bg-black/5 text-[color:var(--ink)] hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"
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
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[color:var(--muted)] transition hover:bg-black/5 hover:text-[color:var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] dark:hover:bg-white/10"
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
                      "flex items-center gap-2 rounded-lg px-2.5 py-1.5 ring-1",
                      isCorrect
                        ? "bg-emerald-500/10 text-emerald-800 ring-emerald-500/30 dark:text-emerald-300"
                        : "bg-black/[0.02] text-[color:var(--ink)] ring-[color:var(--border)] dark:bg-white/[0.03]"
                    )}
                  >
                    <span className="font-semibold">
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
                  className="rounded-lg bg-black/[0.02] px-2.5 py-2 ring-1 ring-[color:var(--border)] dark:bg-white/[0.03]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-1.5">
                      <span className="font-semibold text-[color:var(--muted)]">{stmt.id})</span>
                      <RichContent
                        content={stmt.text}
                        inline
                        className="min-w-0 flex-1 text-[color:var(--ink)]"
                      />
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 font-semibold",
                        stmt.correct
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "bg-[color:var(--accent-2)]/15 text-[color:var(--accent-2)]"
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

          <div className="rounded-lg bg-black/[0.03] px-3 py-2 text-[color:var(--muted)] dark:bg-white/[0.04]">
            <span className="font-semibold text-[color:var(--ink)]">Giải thích: </span>
            <RichContent content={q.explanation} className="mt-0.5 text-current" />
          </div>
        </div>
      )}
    </article>
  );
}
