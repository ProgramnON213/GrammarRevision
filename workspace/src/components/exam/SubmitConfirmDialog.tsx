import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

type SubmitConfirmDialogProps = {
  isOpen: boolean;
  totalQuestions: number;
  completedCount: number;
  partialCount: number;
  flaggedCount: number;
  onCancel: () => void;
  onConfirm: () => void;
};

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export default function SubmitConfirmDialog({
  isOpen,
  totalQuestions,
  completedCount,
  partialCount,
  flaggedCount,
  onCancel,
  onConfirm,
}: SubmitConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancelRef.current();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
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
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && document.contains(prev)) {
        prev.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const unansweredCount = Math.max(0, totalQuestions - completedCount - partialCount);
  const incompleteCount = unansweredCount + partialCount;
  const hasWarnings = incompleteCount > 0 || flaggedCount > 0;

  let warningText: string | null = null;
  if (unansweredCount > 0 && partialCount > 0) {
    warningText = `Bạn còn ${unansweredCount} câu chưa làm và ${partialCount} câu Đúng / Sai chưa chọn đủ tất cả các ý. Các câu/ý bỏ trống sẽ không có điểm.`;
  } else if (unansweredCount > 0) {
    warningText = `Bạn còn ${unansweredCount} câu chưa làm. Các câu bỏ trống sẽ tính 0 điểm.`;
  } else if (partialCount > 0) {
    warningText = `Bạn còn ${partialCount} câu Đúng / Sai chưa chọn đủ tất cả các ý. Các ý bỏ trống sẽ không có điểm.`;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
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
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <div
              className={
                hasWarnings
                  ? "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[color:var(--warn-border)] bg-[color:var(--warn-soft)] text-[color:var(--warn)]"
                  : "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] text-[color:var(--ok)]"
              }
            >
              {hasWarnings ? (
                <AlertTriangle size={20} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={20} aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="submit-dialog-title"
                className="text-xl font-semibold tracking-tight text-[color:var(--ink)]"
              >
                Xác nhận nộp bài?
              </h2>
              <p id="submit-dialog-desc" className="mt-1 text-sm text-[color:var(--muted)]">
                Sau khi nộp, bài làm của bạn sẽ được chấm điểm ngay lập tức.
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-3 text-center">
            <div>
              <dt className="text-xs text-[color:var(--muted)]">Đã hoàn thành</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[color:var(--ink)]">
                {completedCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--muted)]">Chưa xong</dt>
              <dd
                className={
                  incompleteCount > 0
                    ? "mt-0.5 font-mono text-lg font-semibold tabular-nums text-[color:var(--warn)]"
                    : "mt-0.5 font-mono text-lg font-semibold tabular-nums text-[color:var(--ink)]"
                }
              >
                {incompleteCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--muted)]">Đánh dấu</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-[color:var(--ink)]">
                {flaggedCount}
              </dd>
            </div>
          </dl>

          {warningText && (
            <p className="mt-3 rounded-lg border border-[color:var(--warn-border)] bg-[color:var(--warn-soft)] px-3 py-2 text-xs font-medium text-[color:var(--warn)]">
              {warningText}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onCancel} className="min-h-[40px]">
              Tiếp tục làm bài
            </Button>
            <Button type="button" variant="primary" onClick={onConfirm} className="min-h-[40px]">
              Nộp bài
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
