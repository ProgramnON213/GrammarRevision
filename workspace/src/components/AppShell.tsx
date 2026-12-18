import type { ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import Button from "@/components/ui/Button";

export default function AppShell({ children }: { children: ReactNode }) {
  const { toggleTheme, isDark } = useTheme();

  return (
    <div className="min-h-screen overflow-x-clip px-4 py-5 sm:px-6 sm:py-6">
      <div className="mx-auto w-full max-w-5xl">
        <header className="no-print flex items-center justify-between gap-4 border-b border-[color:var(--border)] pb-4">
          <div className="flex items-baseline gap-3">
            <span
              className={cn(
                "text-lg font-semibold tracking-tight",
                "font-[Fraunces] text-[color:var(--ink)]"
              )}
            >
              Grammar Exam
            </span>
            <span className="hidden text-xs text-[color:var(--muted)] sm:inline">
              Link-only assessment
            </span>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={toggleTheme}
            className="px-3 py-1.5"
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          >
            {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
          </Button>
        </header>

        <main className="mt-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
