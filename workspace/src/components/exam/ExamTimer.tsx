import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { formatRemainingTime, startCountdown } from "@/utils/examSession";
import { cn } from "@/lib/utils";

type ExamTimerProps = {
  endsAt: string;
  onExpire: () => void;
};

export default function ExamTimer({ endsAt, onExpire }: ExamTimerProps) {
  const endMs = Date.parse(endsAt);
  const validEnd = !Number.isNaN(endMs);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    validEnd ? Math.max(0, Math.ceil((endMs - Date.now()) / 1000)) : 0
  );
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!validEnd) return;
    return startCountdown(endMs, setRemainingSeconds, () => onExpireRef.current());
  }, [endMs, validEnd]);

  if (!validEnd) return null;

  const formatted = formatRemainingTime(remainingSeconds * 1000);
  const isLowTime = remainingSeconds <= 60;

  return (
    <div
      aria-live="off"
      aria-label={`Thời gian còn lại ${formatted}`}
      className={cn(
        "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums sm:text-sm",
        isLowTime
          ? "border-[color:var(--bad-border)] bg-[color:var(--bad-soft)] text-[color:var(--bad)]"
          : "border-[color:var(--border)] bg-[color:var(--subtle)] text-[color:var(--ink)]"
      )}
    >
      <Clock size={14} aria-hidden="true" />
      <span>{formatted}</span>
    </div>
  );
}
