import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import { getQuestionTypeLabel } from "@/utils/questionValidation";
import { formatPoints, type GradedItemStatus, type GradedQuestion } from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Pill, { type PillTone } from "@/components/ui/Pill";
import { RichContent } from "@/components/rich/RichContent";

type ScorecardReviewItemProps = {
  item: GradedQuestion;
  number: number;
};

function getStatusMeta(status: GradedItemStatus): {
  label: string;
  tone: PillTone;
  kind: "correct" | "partial" | "wrong";
} {
  switch (status) {
    case "correct":
      return {
        label: "Đúng",
        tone: "ok",
        kind: "correct",
      };
    case "partial":
      return {
        label: "Đúng một phần",
        tone: "warn",
        kind: "partial",
      };
    case "unanswered":
      return {
        label: "Bỏ trống",
        tone: "bad",
        kind: "wrong",
      };
    default:
      return {
        label: "Sai",
        tone: "bad",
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
    <Card
      className={cn(
        "border-l-4 p-5 print:border-zinc-300 print:bg-white print:text-[#141210] print:shadow-none",
        item.status === "correct" && "border-l-[color:var(--ok-solid)]",
        item.status === "partial" && "border-l-[color:var(--warn-solid)]",
        (item.status === "incorrect" || item.status === "unanswered") &&
          "border-l-[color:var(--bad-solid)]"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold tabular-nums text-[color:var(--muted)] print:text-zinc-600">
            Câu {number}
          </span>
          <Pill className="font-medium text-[color:var(--ink)] print:border-zinc-300 print:bg-zinc-100 print:text-[#141210]">
            {getQuestionTypeLabel(item.question.type)}
          </Pill>
          <Pill className="print:border-zinc-300 print:bg-zinc-100 print:text-[#141210]">
            {item.question.category} · {item.question.subcategory}
          </Pill>
          <Pill className="font-mono tabular-nums print:border-zinc-300 print:bg-zinc-100 print:text-[#141210]">
            {formatPoints(item.earnedPoints)} / {formatPoints(item.maxPoints)} điểm
          </Pill>
        </div>

        <Pill
          tone={statusMeta.tone}
          className="font-semibold print:border-zinc-300 print:bg-white print:text-[#141210]"
        >
          {statusMeta.kind === "correct" && <CheckCircle2 size={14} aria-hidden="true" />}
          {statusMeta.kind === "partial" && <MinusCircle size={14} aria-hidden="true" />}
          {statusMeta.kind === "wrong" && <XCircle size={14} aria-hidden="true" />}
          <span>{statusMeta.label}</span>
        </Pill>
      </div>

      <div className="mt-3">
        <RichContent
          content={item.question.question}
          className="text-sm font-medium leading-relaxed text-[color:var(--ink)] print:text-[#141210]"
        />
      </div>

      {item.question.type === "mcq" && (
        <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div
            className={cn(
              "rounded-xl border px-3.5 py-2.5 print:border-zinc-300 print:bg-white print:text-[#141210]",
              item.correct
                ? "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)]"
                : "border-[color:var(--bad-border)] bg-[color:var(--bad-soft)]"
            )}
          >
            <span className="block text-[11px] font-medium text-[color:var(--muted)] print:text-zinc-600">
              Bạn chọn
            </span>
            <div
              className={cn(
                "mt-0.5 font-semibold print:text-[#141210]",
                item.correct
                  ? "text-[color:var(--ok)]"
                  : "text-[color:var(--bad)]"
              )}
            >
              {item.answer?.type === "mcq" ? (
                <RichContent content={item.answer.selected} inline className="text-current" />
              ) : (
                "Chưa chọn"
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] px-3.5 py-2.5 print:border-zinc-300 print:bg-white print:text-[#141210]">
            <span className="block text-[11px] font-medium text-[color:var(--muted)] print:text-zinc-600">
              Đáp án đúng
            </span>
            <div className="mt-0.5 font-semibold text-[color:var(--ok)] print:text-[#141210]">
              <RichContent content={item.question.correctAnswer} inline className="text-current" />
            </div>
          </div>
        </div>
      )}

      {item.question.type === "multi_select" && (
        <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] px-3.5 py-2.5 print:border-zinc-300 print:bg-white print:text-[#141210]">
            <span className="block text-[11px] font-medium text-[color:var(--muted)] print:text-zinc-600">
              Bạn chọn
            </span>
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
                        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold print:border-zinc-300 print:bg-white print:text-[#141210]",
                        isExpected
                          ? "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] text-[color:var(--ok)]"
                          : "border-[color:var(--bad-border)] bg-[color:var(--bad-soft)] text-[color:var(--bad)]"
                      )}
                    >
                      <RichContent content={opt} inline className="text-current" />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <span className="mt-0.5 block font-semibold text-[color:var(--bad)] print:text-[#141210]">
                Chưa chọn
              </span>
            )}
          </div>

          <div className="rounded-xl border border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] px-3.5 py-2.5 print:border-zinc-300 print:bg-white print:text-[#141210]">
            <span className="block text-[11px] font-medium text-[color:var(--muted)] print:text-zinc-600">
              Đáp án đúng
            </span>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {item.question.correctAnswers.map((opt, idx) => (
                <li
                  key={`${item.questionId}-expected-${idx}`}
                  className="inline-flex items-center gap-1 rounded-md border border-[color:var(--ok-border)] bg-[color:var(--card)] px-2 py-0.5 font-semibold text-[color:var(--ok)] print:border-zinc-300 print:bg-white print:text-[#141210]"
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
              className={cn(
                "rounded-xl border px-3.5 py-2.5 text-xs print:border-zinc-300 print:bg-white print:text-[#141210]",
                stmt.correct
                  ? "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)]"
                  : "border-[color:var(--bad-border)] bg-[color:var(--bad-soft)]"
              )}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <span className="font-mono font-semibold text-[color:var(--muted)] print:text-zinc-600">
                    {stmt.id})
                  </span>
                  <RichContent
                    content={stmt.text}
                    inline
                    className="min-w-0 flex-1 leading-relaxed text-[color:var(--ink)] print:text-[#141210]"
                  />
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[color:var(--muted)] print:text-zinc-600">
                    Bạn chọn:{" "}
                    <strong
                      className={cn(
                        "font-semibold print:text-[#141210]",
                        stmt.correct
                          ? "text-[color:var(--ok)]"
                          : "text-[color:var(--bad)]"
                      )}
                    >
                      {formatBoolChoice(stmt.chosen)}
                    </strong>
                  </span>
                  <span className="text-[11px] text-[color:var(--muted)] print:text-zinc-600">
                    Đáp án:{" "}
                    <strong className="font-semibold text-[color:var(--ok)] print:text-[#141210]">
                      {formatBoolChoice(stmt.expected)}
                    </strong>
                  </span>
                  {stmt.correct ? (
                    <CheckCircle2
                      size={14}
                      className="text-[color:var(--ok)] print:text-[#141210]"
                      aria-label="Ý đúng"
                    />
                  ) : (
                    <XCircle
                      size={14}
                      className="text-[color:var(--bad)] print:text-[#141210]"
                      aria-label="Ý sai"
                    />
                  )}
                </div>
              </div>

              {stmt.explanation && (
                <div className="mt-1.5 border-t border-[color:var(--border)] pt-1.5 text-[11px] text-[color:var(--muted)] print:border-zinc-300 print:text-zinc-700">
                  <span className="font-semibold text-[color:var(--ink)] print:text-[#141210]">
                    Ghi chú ý {stmt.id}):{" "}
                  </span>
                  <RichContent content={stmt.explanation} inline className="text-current" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[color:var(--muted)] print:border-zinc-300 print:bg-white print:text-[#141210]">
        <span className="mb-1 block font-semibold text-[color:var(--ink)] print:text-[#141210]">
          Giải thích:
        </span>
        <RichContent content={item.question.explanation} className="text-current" />
      </div>
    </Card>
  );
}
