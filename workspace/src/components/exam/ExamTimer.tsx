import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { formatRemainingTime } from "@/utils/examSession";
import { cn } from "@/lib/utils";

type ExamTimerProps = {
  endsAt: string;
  onExpire: () => void;
};

function computeRemainingSeconds(endMs: number): number {
  return Math.max(0, Math.ceil((endMs - Date.now()) / 1000));
}

export default function ExamTimer({ endsAt, onExpire }: ExamTimerProps) {
  const endMs = Date.parse(endsAt);
  const validEnd = !Number.isNaN(endMs);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    validEnd ? computeRemainingSeconds(endMs) : 0
  );
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!validEnd) return;
    expiredRef.current = false;

    const tick = () => {
      const leftMs = endMs - Date.now();
      if (leftMs <= 0) {
        setRemainingSeconds(0);
        if (!expiredRef.current) {
          expiredRef.current = true;
          onExpireRef.current();
        }
        return;
      }

      const nextSeconds = Math.ceil(leftMs / 1000);
      setRemainingSeconds((prev) => (prev === nextSeconds ? prev : nextSeconds));
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [endMs, validEnd]);

  if (!validEnd) return null;

  const formatted = formatRemainingTime(remainingSeconds * 1000);
  const isLowTime = remainingSeconds <= 60;

  return (
    <div
      aria-live="off"
      aria-label={`Time remaining ${formatted}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-semibold ring-1",
        isLowTime
          ? "bg-[color:var(--accent-2)]/15 text-[color:var(--accent-2)] ring-[color:var(--accent-2)]/40"
          : "bg-white/60 text-[color:var(--ink)] ring-[color:var(--border)] dark:bg-white/5"
      )}
    >
      <Clock size={15} aria-hidden="true" />
      <span>{formatted}</span>
    </div>
  );
}
