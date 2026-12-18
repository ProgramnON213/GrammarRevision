import { Flag } from "lucide-react";
import type { QuestionId } from "@/types/grammar";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";

type QuestionPaletteProps = {
  questionOrder: QuestionId[];
  currentIndex: number;
  answers: Record<QuestionId, string>;
  flaggedIds: QuestionId[];
  onSelectQuestion: (index: number) => void;
};

export default function QuestionPalette({
  questionOrder,
  currentIndex,
  answers,
  flaggedIds,
  onSelectQuestion,
}: QuestionPaletteProps) {
  const flaggedSet = new Set(flaggedIds);
  const answeredCount = questionOrder.filter((id) => Boolean(answers[id])).length;

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[color:var(--ink)]">Question Navigator</h2>
        <span className="text-xs font-medium text-[color:var(--muted)]">
          {answeredCount} / {questionOrder.length} answered
        </span>
      </div>

      <nav aria-label="Question navigator" className="mt-3">
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
          {questionOrder.map((id, index) => {
            const isCurrent = index === currentIndex;
            const isAnswered = Boolean(answers[id]);
            const isFlagged = flaggedSet.has(id);

            const statusParts = [
              `Question ${index + 1}`,
              isAnswered ? "answered" : "unanswered",
              ...(isFlagged ? ["flagged"] : []),
              ...(isCurrent ? ["current"] : []),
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
                  isAnswered
                    ? "bg-[color:var(--ink)] text-[color:var(--paper)]"
                    : "bg-white/60 text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-black/5 dark:bg-white/5 dark:hover:bg-white/10",
                  isCurrent &&
                    "ring-2 ring-[color:var(--accent)] ring-offset-2 ring-offset-[color:var(--paper)]",
                  isFlagged && !isCurrent && "ring-2 ring-[color:var(--accent-2)]"
                )}
              >
                <span>{index + 1}</span>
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
          Answered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-sm bg-white/60 ring-1 ring-[color:var(--border)] dark:bg-white/5"
            aria-hidden="true"
          />
          Unanswered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-sm bg-[color:var(--accent-2)]"
            aria-hidden="true"
          />
          Flagged ({flaggedIds.length})
        </span>
      </div>
    </Card>
  );
}
