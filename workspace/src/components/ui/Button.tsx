import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export default function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]",
        "disabled:pointer-events-none disabled:opacity-45",
        size === "sm" && "px-3 py-1.5 text-xs",
        size === "md" && "px-4 py-2 text-sm",
        variant === "primary" &&
          "bg-[color:var(--accent)] text-[color:var(--accent-fg)] hover:opacity-90 active:opacity-95",
        variant === "secondary" &&
          "border border-[color:var(--border)] bg-[color:var(--card)] text-[color:var(--ink)] hover:bg-[color:var(--subtle)]",
        variant === "ghost" &&
          "text-[color:var(--ink)] hover:bg-[color:var(--subtle)]",
        variant === "danger" &&
          "bg-[color:var(--bad-solid)] text-[color:var(--bad-fg)] hover:opacity-90 active:opacity-95",
        className
      )}
      {...props}
    />
  );
}
