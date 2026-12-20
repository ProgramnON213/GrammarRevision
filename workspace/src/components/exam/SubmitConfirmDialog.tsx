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
                Xác nhận nộp bài?
              </h2>
              <p id="submit-dialog-desc" className="mt-1 text-sm text-[color:var(--muted)]">
                Sau khi nộp, bài làm của bạn sẽ được chấm điểm ngay lập tức.
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-black/[0.03] p-3 text-center ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
            <div>
              <dt className="text-[11px] text-[color:var(--muted)]">Đã hoàn thành</dt>
              <dd className="mt-0.5 text-lg font-semibold text-[color:var(--ink)]">
                {completedCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[color:var(--muted)]">Chưa xong</dt>
              <dd
                className={
                  incompleteCount > 0
                    ? "mt-0.5 text-lg font-semibold text-[color:var(--accent-2)]"
                    : "mt-0.5 text-lg font-semibold text-[color:var(--ink)]"
                }
              >
                {incompleteCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[color:var(--muted)]">Đánh dấu</dt>
              <dd className="mt-0.5 text-lg font-semibold text-[color:var(--ink)]">
                {flaggedCount}
              </dd>
            </div>
          </dl>

          {warningText && (
            <p className="mt-3 text-xs font-medium text-[color:var(--accent-2)]">{warningText}</p>
          )}

          <div className="mt-6 flex items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Tiếp tục làm bài
            </Button>
            <Button type="button" variant="primary" onClick={onConfirm}>
              Nộp bài
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
