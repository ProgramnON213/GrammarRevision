import { formatScoreOutOf10 } from "@/utils/examSession";
import { getScoreRingMetrics, type SemanticTone } from "@/utils/scorecardAnalytics";
import { cn } from "@/lib/utils";

export type ScoreRingProps = {
  scoreOutOf10: number;
  className?: string;
};

const RING_STROKE_CLASS: Record<SemanticTone, string> = {
  ok: "stroke-[color:var(--ok-solid)]",
  accent: "stroke-[color:var(--accent)] print:stroke-[#18181b]",
  warn: "stroke-[color:var(--warn-solid)]",
  bad: "stroke-[color:var(--bad-solid)]",
};

export default function ScoreRing({ scoreOutOf10, className }: ScoreRingProps) {
  const metrics = getScoreRingMetrics(scoreOutOf10);
  const displayScore = formatScoreOutOf10(
    Math.round(metrics.clampedScore * 100) / 100
  );

  return (
    <svg
      role="img"
      aria-label={`Điểm ${displayScore} trên 10`}
      width="92"
      height="92"
      viewBox="0 0 100 100"
      className={cn(
        "shrink-0 text-[color:var(--ink)] print:text-[#141210]",
        className
      )}
    >
      <circle
        cx="50"
        cy="50"
        r={metrics.radius}
        fill="none"
        strokeWidth="9"
        className="stroke-[color:var(--border)] print:stroke-zinc-300"
      />
      <circle
        cx="50"
        cy="50"
        r={metrics.radius}
        fill="none"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={metrics.circumference}
        strokeDashoffset={metrics.dashOffset}
        transform="rotate(-90 50 50)"
        className={RING_STROKE_CLASS[metrics.tone]}
      />
      <text
        x="50"
        y="55"
        textAnchor="middle"
        fill="currentColor"
        fontSize="20"
        fontWeight="700"
        className="font-mono tabular-nums"
      >
        {displayScore}
      </text>
    </svg>
  );
}
