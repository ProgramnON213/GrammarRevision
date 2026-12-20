import { useMemo } from "react";
import { Flag } from "lucide-react";
import type { Question, QuestionId } from "@/types/grammar";
import {
  getAnswerProgressStatus,
  getTrueFalseAnsweredCount,
  type StudentAnswer,
} from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";

type QuestionPaletteProps = {
  questionOrder: QuestionId[];
  questionMap: ReadonlyMap<QuestionId, Question>;
  currentIndex: number;
  answers: Record<QuestionId, StudentAnswer>;
  flaggedIds: QuestionId[];
  onSelectQuestion: (index: number) => void;
};

export default function QuestionPalette({
  questionOrder,
  questionMap,
  currentIndex,
  answers,
  flaggedIds,
  onSelectQuestion,
}: QuestionPaletteProps) {
  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);

  const { entries, completedCount, hasTrueFalse } = useMemo(() => {
    let completed = 0;
    let tfPresent = false;
    const computed = questionOrder.map((id) => {
      const q = questionMap.get(id);
      if (q?.type === "true_false") tfPresent = true;
      const status = q ? getAnswerProgressStatus(q, answers[id]) : "unanswered";
      if (status === "complete") completed += 1;
      return { id, question: q, status };
    });
    return { entries: computed, completedCount: completed, hasTrueFalse: tfPresent };
  }, [questionOrder, questionMap, answers]);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[color:var(--ink)]">Danh sách câu hỏi</h2>
        <span className="text-xs font-medium text-[color:var(--muted)]">
          {completedCount} / {questionOrder.length} hoàn thành
        </span>
      </div>

      <nav aria-label="Danh sách câu hỏi" className="mt-3">
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
          {entries.map(({ id, question: q, status }, index) => {
            const isCurrent = index === currentIndex;
            const isFlagged = flaggedSet.has(id);

            let statusText = "chưa làm";
            if (status === "complete") {
              statusText = "đã làm";
            } else if (status === "partial" && q?.type === "true_false") {
              const answeredStmts = getTrueFalseAnsweredCount(q, answers[id]);
              statusText = `làm dở (${answeredStmts}/${q.statements.length} ý)`;
            }

            const statusParts = [
              `Câu ${index + 1}`,
              statusText,
              ...(isFlagged ? ["đã đánh dấu"] : []),
              ...(isCurrent ? ["đang xem"] : []),
            ];

            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectQuestion(index)}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={statusParts.join(", ")}
                className={cn(
                  "relative flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]",
                  status === "complete" && "bg-[color:var(--ink)] text-[color:var(--paper)]",
                  status === "partial" &&
                    "border border-dashed border-[color:var(--accent)] bg-[color:var(--accent)]/15 text-[color:var(--ink)]",
                  status === "unanswered" &&
                    "bg-white/60 text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-black/5 dark:bg-white/5 dark:hover:bg-white/10",
                  isCurrent &&
                    "ring-2 ring-[color:var(--accent)] ring-offset-2 ring-offset-[color:var(--paper)]",
                  isFlagged && !isCurrent && "ring-2 ring-[color:var(--accent-2)]"
                )}
              >
                <span>{index + 1}</span>
                {status === "partial" && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 h-1 w-3 rounded-full bg-[color:var(--accent)]"
                  />
                )}
                {isFlagged && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[color:var(--accent-2)] text-white"
                  >
                    <Flag size={8} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[color:var(--border)] pt-3 text-[11px] text-[color:var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[color:var(--ink)]" aria-hidden="true" />
          Đã làm
        </span>
        {hasTrueFalse && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm border border-dashed border-[color:var(--accent)] bg-[color:var(--accent)]/20"
              aria-hidden="true"
            />
            Làm dở
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-sm bg-white/60 ring-1 ring-[color:var(--border)] dark:bg-white/5"
            aria-hidden="true"
          />
          Chưa làm
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-sm bg-[color:var(--accent-2)]"
            aria-hidden="true"
          />
          Đánh dấu ({flaggedIds.length})
        </span>
      </div>
    </Card>
  );
}
