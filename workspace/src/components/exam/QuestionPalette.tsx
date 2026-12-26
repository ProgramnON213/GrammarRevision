import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Flag, X } from "lucide-react";
import type { Question, QuestionId } from "@/types/grammar";
import {
  getAnswerProgressStatus,
  getTrueFalseAnsweredCount,
  type StudentAnswer,
} from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";

export type QuestionPaletteProps = {
  questionOrder: QuestionId[];
  questionMap: ReadonlyMap<QuestionId, Question>;
  currentIndex: number;
  answers: Record<QuestionId, StudentAnswer>;
  flaggedIds: QuestionId[];
  onSelectQuestion: (index: number) => void;
  isOpen?: boolean;
  onClose?: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
};

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export default function QuestionPalette({
  questionOrder,
  questionMap,
  currentIndex,
  answers,
  flaggedIds,
  onSelectQuestion,
  isOpen,
  onClose,
  returnFocusRef,
}: QuestionPaletteProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isVisible = isOpen !== false;

  useEffect(() => {
    if (!isVisible) return;

    const focusTarget = closeButtonRef.current ?? dialogRef.current;
    focusTarget?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && onCloseRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && onCloseRef.current && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter(
          (el) =>
            !el.hasAttribute("disabled") &&
            el.getAttribute("aria-hidden") !== "true" &&
            el.tabIndex >= 0
        );

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement;

        if (event.shiftKey) {
          if (activeEl === first || !dialogRef.current.contains(activeEl)) {
            event.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !dialogRef.current.contains(activeEl)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    const triggerRef = returnFocusRef;
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (triggerRef?.current && document.contains(triggerRef.current)) {
        triggerRef.current.focus();
      }
    };
  }, [isVisible, returnFocusRef]);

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

  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={() => onClose?.()}
    >
      <div
        id="question-palette-drawer"
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="question-palette-title"
        className="w-full max-w-2xl focus:outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <Card className="max-h-[82vh] overflow-y-auto rounded-b-none rounded-t-2xl p-5 sm:rounded-2xl sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2
                id="question-palette-title"
                className="text-base font-semibold text-[color:var(--ink)]"
              >
                Danh sách câu hỏi
              </h2>
              <span className="font-mono text-xs font-medium tabular-nums text-[color:var(--muted)]">
                {completedCount} / {questionOrder.length} hoàn thành
              </span>
            </div>

            {onClose && (
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Đóng danh sách câu hỏi"
                className={cn(
                  "inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)] transition-colors hover:bg-[color:var(--subtle)]",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]"
                )}
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <nav aria-label="Danh sách câu hỏi" className="mt-4">
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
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
                    onClick={() => {
                      onSelectQuestion(index);
                      onClose?.();
                    }}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={statusParts.join(", ")}
                    className={cn(
                      "relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]",
                      status === "complete" &&
                        "border border-[color:var(--accent)] bg-[color:var(--accent)] text-[color:var(--accent-fg)]",
                      status === "partial" &&
                        "border border-dashed border-[color:var(--warn-border)] bg-[color:var(--warn-soft)] text-[color:var(--warn)]",
                      status === "unanswered" &&
                        "border border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)] hover:bg-[color:var(--subtle)]",
                      isCurrent &&
                        "ring-2 ring-[color:var(--focus-ring)] ring-offset-2 ring-offset-[color:var(--card)]"
                    )}
                  >
                    <span>{index + 1}</span>
                    {status === "partial" && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1 h-1 w-3 rounded-full bg-[color:var(--warn-solid)]"
                      />
                    )}
                    {isFlagged && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[color:var(--warn-solid)] text-[color:var(--warn-fg)]"
                      >
                        <Flag size={8} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[color:var(--border)] pt-3 text-xs text-[color:var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm bg-[color:var(--accent)]"
                aria-hidden="true"
              />
              Đã làm
            </span>
            {hasTrueFalse && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm border border-dashed border-[color:var(--warn-border)] bg-[color:var(--warn-soft)]"
                  aria-hidden="true"
                />
                Làm dở
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm border border-[color:var(--border)] bg-[color:var(--card)]"
                aria-hidden="true"
              />
              Chưa làm
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <span
                className="h-2.5 w-2.5 rounded-sm bg-[color:var(--warn-solid)]"
                aria-hidden="true"
              />
              Đánh dấu ({flaggedIds.length})
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
