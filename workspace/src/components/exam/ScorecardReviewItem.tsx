import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import type { QuestionType } from "@/types/grammar";
import { formatPoints, type GradedItemStatus, type GradedQuestion } from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Pill from "@/components/ui/Pill";
import { RichContent } from "@/components/rich/RichContent";

type ScorecardReviewItemProps = {
  item: GradedQuestion;
  number: number;
};

function getQuestionTypeLabel(type: QuestionType): string {
  switch (type) {
    case "mcq":
      return "Trắc nghiệm";
    case "multi_select":
      return "Chọn nhiều đáp án";
    case "true_false":
      return "Đúng / Sai";
  }
}

function getStatusMeta(status: GradedItemStatus): {
  label: string;
  className: string;
  kind: "correct" | "partial" | "wrong";
} {
  switch (status) {
    case "correct":
      return {
        label: "Đúng",
        className: "text-emerald-700 dark:text-emerald-400",
        kind: "correct",
      };
    case "partial":
      return {
        label: "Đúng một phần",
        className: "text-amber-700 dark:text-amber-400",
        kind: "partial",
      };
    case "unanswered":
      return {
        label: "Bỏ trống",
        className: "text-[color:var(--accent-2)]",
        kind: "wrong",
      };
    default:
      return {
        label: "Sai",
        className: "text-[color:var(--accent-2)]",
        kind: "wrong",
      };
  }
}

function formatBoolChoice(value: boolean | null): string {
  if (value === true) return "Đúng";
  if (value === false) return "Sai";
  return "Bỏ trống";
}

export default function ScorecardReviewItem({ item, number }: ScorecardReviewItemProps) {
  const statusMeta = getStatusMeta(item.status);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[color:var(--muted)]">Câu {number}</span>
          <Pill className="font-medium text-[color:var(--ink)]">
            {getQuestionTypeLabel(item.question.type)}
          </Pill>
          <Pill>
            {item.question.category} · {item.question.subcategory}
          </Pill>
          <Pill>
            {formatPoints(item.earnedPoints)} / {formatPoints(item.maxPoints)} điểm
          </Pill>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs font-semibold",
            statusMeta.className
          )}
        >
          {statusMeta.kind === "correct" && <CheckCircle2 size={14} aria-hidden="true" />}
          {statusMeta.kind === "partial" && <MinusCircle size={14} aria-hidden="true" />}
          {statusMeta.kind === "wrong" && <XCircle size={14} aria-hidden="true" />}
          <span>{statusMeta.label}</span>
        </span>
      </div>

      <div className="mt-3">
        <RichContent
          content={item.question.question}
          className="text-sm font-medium leading-relaxed text-[color:var(--ink)]"
        />
      </div>

      {item.question.type === "mcq" && (
        <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-lg bg-black/[0.03] px-3 py-2 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
            <span className="block text-[11px] text-[color:var(--muted)]">Bạn chọn</span>
            <div
              className={cn(
                "mt-0.5 font-semibold",
                item.correct
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-[color:var(--accent-2)]"
              )}
            >
              {item.answer?.type === "mcq" ? (
                <RichContent content={item.answer.selected} inline className="text-current" />
              ) : (
                "Chưa chọn"
              )}
            </div>
          </div>

          <div className="rounded-lg bg-black/[0.03] px-3 py-2 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
            <span className="block text-[11px] text-[color:var(--muted)]">Đáp án đúng</span>
            <div className="mt-0.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <RichContent content={item.question.correctAnswer} inline className="text-current" />
            </div>
          </div>
        </div>
      )}

      {item.question.type === "multi_select" && (
        <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-lg bg-black/[0.03] px-3 py-2 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
            <span className="block text-[11px] text-[color:var(--muted)]">Bạn chọn</span>
            {item.answer?.type === "multi_select" && item.answer.selected.length > 0 ? (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {item.answer.selected.map((opt, idx) => {
                  const isExpected =
                    item.question.type === "multi_select" &&
                    item.question.correctAnswers.includes(opt);
                  return (
                    <li
                      key={`${item.questionId}-chosen-${idx}`}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ring-1",
                        isExpected
                          ? "bg-emerald-500/10 text-emerald-700 ring-emerald-600/30 dark:text-emerald-400"
                          : "bg-[color:var(--accent-2)]/10 text-[color:var(--accent-2)] ring-[color:var(--accent-2)]/30"
                      )}
                    >
                      <RichContent content={opt} inline className="text-current" />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <span className="mt-0.5 block font-semibold text-[color:var(--accent-2)]">
                Chưa chọn
              </span>
            )}
          </div>

          <div className="rounded-lg bg-black/[0.03] px-3 py-2 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
            <span className="block text-[11px] text-[color:var(--muted)]">Đáp án đúng</span>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {item.question.correctAnswers.map((opt, idx) => (
                <li
                  key={`${item.questionId}-expected-${idx}`}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-600/30 dark:text-emerald-400"
                >
                  <RichContent content={opt} inline className="text-current" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {item.question.type === "true_false" && item.statementResults && (
        <div className="mt-3 space-y-2">
          {item.statementResults.map((stmt) => (
            <div
              key={`${item.questionId}-${stmt.id}`}
              className="rounded-lg bg-black/[0.03] px-3 py-2.5 text-xs ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <span className="font-semibold text-[color:var(--muted)]">{stmt.id})</span>
                  <RichContent
                    content={stmt.text}
                    inline
                    className="min-w-0 flex-1 leading-relaxed text-[color:var(--ink)]"
                  />
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[color:var(--muted)]">
                    Bạn chọn:{" "}
                    <strong
                      className={cn(
                        "font-semibold",
                        stmt.correct
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-[color:var(--accent-2)]"
                      )}
                    >
                      {formatBoolChoice(stmt.chosen)}
                    </strong>
                  </span>
                  <span className="text-[11px] text-[color:var(--muted)]">
                    Đáp án:{" "}
                    <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatBoolChoice(stmt.expected)}
                    </strong>
                  </span>
                  {stmt.correct ? (
                    <CheckCircle2
                      size={14}
                      className="text-emerald-700 dark:text-emerald-400"
                      aria-label="Ý đúng"
                    />
                  ) : (
                    <XCircle
                      size={14}
                      className="text-[color:var(--accent-2)]"
                      aria-label="Ý sai"
                    />
                  )}
                </div>
              </div>

              {stmt.explanation && (
                <div className="mt-1.5 border-t border-[color:var(--border)]/60 pt-1.5 text-[11px] text-[color:var(--muted)]">
                  <span className="font-semibold text-[color:var(--ink)]">Ghi chú ý {stmt.id}): </span>
                  <RichContent content={stmt.explanation} inline className="text-current" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 rounded-lg bg-black/[0.025] px-3.5 py-2.5 text-xs leading-relaxed text-[color:var(--muted)] dark:bg-white/[0.03]">
        <span className="mb-1 block font-semibold text-[color:var(--ink)]">Giải thích:</span>
        <RichContent content={item.question.explanation} className="text-current" />
      </div>
    </Card>
  );
}
