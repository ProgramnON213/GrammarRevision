import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

type SubmitConfirmDialogProps = {
  isOpen: boolean;
  totalQuestions: number;
  answeredCount: number;
  flaggedCount: number;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function SubmitConfirmDialog({
  isOpen,
  totalQuestions,
  answeredCount,
  flaggedCount,
  onCancel,
  onConfirm,
}: SubmitConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const hasWarnings = unansweredCount > 0 || flaggedCount > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-dialog-title"
        aria-describedby="submit-dialog-desc"
        className="w-full max-w-md focus:outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <Card className="bg-[color:var(--paper)] p-6">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/5 dark:bg-white/10">
              {hasWarnings ? (
                <AlertTriangle
                  size={20}
                  className="text-[color:var(--accent-2)]"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  size={20}
                  className="text-[color:var(--accent)]"
                  aria-hidden="true"
                />
              )}
            </div>
            <div>
              <h2
                id="submit-dialog-title"
                className="font-[Fraunces] text-xl font-semibold text-[color:var(--ink)]"
              >
                Submit your test?
              </h2>
              <p id="submit-dialog-desc" className="mt-1 text-sm text-[color:var(--muted)]">
                Once submitted, your answers will be graded immediately.
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-black/[0.03] p-3 text-center ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
            <div>
              <dt className="text-[11px] text-[color:var(--muted)]">Answered</dt>
              <dd className="mt-0.5 text-lg font-semibold text-[color:var(--ink)]">
                {answeredCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[color:var(--muted)]">Unanswered</dt>
              <dd
                className={
                  unansweredCount > 0
                    ? "mt-0.5 text-lg font-semibold text-[color:var(--accent-2)]"
                    : "mt-0.5 text-lg font-semibold text-[color:var(--ink)]"
                }
              >
                {unansweredCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[color:var(--muted)]">Flagged</dt>
              <dd className="mt-0.5 text-lg font-semibold text-[color:var(--ink)]">
                {flaggedCount}
              </dd>
            </div>
          </dl>

          {unansweredCount > 0 && (
            <p className="mt-3 text-xs font-medium text-[color:var(--accent-2)]">
              You still have {unansweredCount} unanswered{" "}
              {unansweredCount === 1 ? "question" : "questions"}. Unanswered questions receive 0
              points.
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Keep reviewing
            </Button>
            <Button type="button" variant="primary" onClick={onConfirm}>
              Submit test
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
