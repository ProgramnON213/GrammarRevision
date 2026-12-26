import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type PillTone = "neutral" | "accent" | "ok" | "bad" | "warn";

export type PillProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: PillTone;
};

export default function Pill({
  className,
  tone = "neutral",
  ...props
}: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tone === "neutral" &&
          "border-[color:var(--border)] bg-[color:var(--subtle)] text-[color:var(--ink)]",
        tone === "accent" &&
          "border-[color:var(--accent-border)] bg-[color:var(--accent-soft)] text-[color:var(--ink)]",
        tone === "ok" &&
          "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] text-[color:var(--ok)]",
        tone === "bad" &&
          "border-[color:var(--bad-border)] bg-[color:var(--bad-soft)] text-[color:var(--bad)]",
        tone === "warn" &&
          "border-[color:var(--warn-border)] bg-[color:var(--warn-soft)] text-[color:var(--warn)]",
        className
      )}
      {...props}
    />
  );
}
