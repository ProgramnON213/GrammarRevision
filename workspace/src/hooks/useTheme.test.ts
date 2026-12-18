import { afterEach, describe, expect, it, vi } from "vitest";
import { readInitialTheme } from "@/hooks/useTheme";

describe("readInitialTheme", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns saved light or dark theme from localStorage", () => {
    vi.stubGlobal("window", {
      localStorage: { getItem: () => "dark" },
      matchMedia: () => ({ matches: false }),
    });
    expect(readInitialTheme()).toBe("dark");
  });

  it("ignores invalid localStorage values and falls back to prefers-color-scheme", () => {
    vi.stubGlobal("window", {
      localStorage: { getItem: () => "sepia invalid-class" },
      matchMedia: () => ({ matches: true }),
    });
    expect(readInitialTheme()).toBe("dark");
  });

  it("survives throwing localStorage and matchMedia without crashing", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
      },
      matchMedia: () => {
        throw new Error("Not supported");
      },
    });
    expect(readInitialTheme()).toBe("light");
  });
});
