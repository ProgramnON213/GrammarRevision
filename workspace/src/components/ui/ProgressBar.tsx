import { cn } from "@/lib/utils";

export type ProgressBarTone = "ok" | "accent" | "warn" | "bad";

export type ProgressBarProps = {
  value: number;
  max: number;
  tone?: ProgressBarTone;
  label?: string;
  className?: string;
};

const TONE_FILL: Record<ProgressBarTone, string> = {
  ok: "var(--ok-solid)",
  accent: "var(--accent)",
  warn: "var(--warn-solid)",
  bad: "var(--bad-solid)",
};

export default function ProgressBar({
  value,
  max,
  tone = "ok",
  label,
  className,
}: ProgressBarProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const rawValue = Number.isFinite(value) ? value : 0;
  const clampedValue = safeMax > 0 ? Math.min(safeMax, Math.max(0, rawValue)) : 0;
  const percent = safeMax > 0 ? (clampedValue / safeMax) * 100 : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clampedValue}
      className={cn(
        "h-1 w-full overflow-hidden bg-[color:var(--subtle)]",
        className
      )}
    >
      <div
        className="h-full transition-[width] duration-300 ease-out"
        style={{
          width: `${percent}%`,
          backgroundColor: TONE_FILL[tone],
        }}
      />
    </div>
  );
}
