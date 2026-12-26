import { createContext, useContext, useEffect } from "react";

export const ShellFocusContext = createContext<((active: boolean) => void) | null>(null);

/**
 * Collapses the outer AppShell header and page container padding while `active`
 * is true (e.g. during Zen CBT active exam taking), restoring normal chrome
 * automatically when `active` becomes false or the caller unmounts.
 * Safe no-op when called outside `<AppShell>`.
 */
export function useShellFocusMode(active: boolean): void {
  const setFocusMode = useContext(ShellFocusContext);

  useEffect(() => {
    if (!setFocusMode || !active) return;
    setFocusMode(true);
    return () => {
      setFocusMode(false);
    };
  }, [active, setFocusMode]);
}
