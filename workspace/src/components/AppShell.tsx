import { useState, type ReactNode } from "react";
import { Moon, Sun, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import { ShellFocusContext } from "@/hooks/useShellFocusMode";
import Button from "@/components/ui/Button";

export default function AppShell({ children }: { children: ReactNode }) {
  const { toggleTheme, isDark } = useTheme();
  const [focusMode, setFocusMode] = useState(false);

  return (
    <ShellFocusContext.Provider value={setFocusMode}>
      <div className="min-h-screen overflow-x-clip">
        {!focusMode && (
          <header className="no-print border-b border-[color:var(--border)] bg-[color:var(--card)]">
            <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
              <div className="flex items-baseline gap-3">
                <a
                  href="#/"
                  className="text-base font-semibold tracking-tight text-[color:var(--ink)] transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)] rounded-md sm:text-lg"
                >
                  Đề Thi Trực Tuyến
                </a>
                <span className="hidden text-xs text-[color:var(--muted)] sm:inline">
                  Thi qua liên kết riêng
                </span>
              </div>

              <div className="flex items-center gap-2">
                {import.meta.env.DEV && (
                  <a
                    href="#/teacher"
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--border)] px-3 py-1.5 text-xs font-medium transition-colors",
                      "bg-[color:var(--subtle)] text-[color:var(--ink)] hover:bg-[color:var(--border)]/60",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]"
                    )}
                  >
                    <Wrench size={14} aria-hidden="true" />
                    <span>Soạn đề (GV)</span>
                  </a>
                )}

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={toggleTheme}
                  aria-label={
                    isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"
                  }
                >
                  {isDark ? (
                    <Sun size={15} aria-hidden="true" />
                  ) : (
                    <Moon size={15} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{isDark ? "Sáng" : "Tối"}</span>
                </Button>
              </div>
            </div>
          </header>
        )}

        <main
          className={
            focusMode
              ? "min-h-screen w-full min-w-0"
              : "mx-auto w-full max-w-5xl min-w-0 px-4 py-6 sm:px-6"
          }
        >
          {children}
        </main>
      </div>
    </ShellFocusContext.Provider>
  );
}
