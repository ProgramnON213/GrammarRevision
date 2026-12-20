import type { ReactNode } from "react";
import { Moon, Sun, Wrench } from "lucide-react";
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
              Đề Thi Trực Tuyến
            </span>
            <span className="hidden text-xs text-[color:var(--muted)] sm:inline">
              Thi qua liên kết riêng
            </span>
          </div>

          <div className="flex items-center gap-2">
            {import.meta.env.DEV && (
              <a
                href="#/teacher"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                  "bg-[color:var(--card)] text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-white/70 dark:hover:bg-white/10",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
                )}
              >
                <Wrench size={14} aria-hidden="true" />
                <span>Soạn đề (GV)</span>
              </a>
            )}

            <Button
              type="button"
              variant="secondary"
              onClick={toggleTheme}
              className="px-3 py-1.5"
              aria-label={
                isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"
              }
            >
              {isDark ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isDark ? "Sáng" : "Tối"}</span>
            </Button>
          </div>
        </header>

        <main className="mt-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
