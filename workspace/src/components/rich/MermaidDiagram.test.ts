// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderMermaidSvg, type MermaidApi } from "@/utils/mermaidRenderer";

describe("renderMermaidSvg", () => {
  it("initializes Mermaid with strict securityLevel, startOnLoad=false, and matching theme", async () => {
    const initialize = vi.fn();
    const render = vi.fn(async () => ({
      svg: '<svg viewBox="0 0 100 50"><rect width="100" height="50" /></svg>',
    }));
    const fakeMermaid: MermaidApi = { initialize, render };

    const lightResult = await renderMermaidSvg("graph TD\nA-->B", {
      id: "mmd-light-1",
      isDark: false,
      loadMermaid: async () => fakeMermaid,
    });

    expect(lightResult.ok).toBe(true);
    expect(initialize).toHaveBeenCalledWith({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "default",
    });
    expect(render).toHaveBeenCalledWith("mmd-light-1", "graph TD\nA-->B");

    const darkResult = await renderMermaidSvg("graph TD\nA-->B", {
      id: "mmd-dark-1",
      isDark: true,
      loadMermaid: async () => fakeMermaid,
    });

    expect(darkResult.ok).toBe(true);
    expect(initialize).toHaveBeenLastCalledWith({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "dark",
    });
  });

  it("sanitizes rendered Mermaid SVG output against XSS payloads", async () => {
    const fakeMermaid: MermaidApi = {
      initialize: vi.fn(),
      render: vi.fn(async () => ({
        svg: '<svg onload="alert(1)" viewBox="0 0 20 20"><script>alert(2)</script><circle cx="10" cy="10" r="5" /></svg>',
      })),
    };

    const result = await renderMermaidSvg("graph LR\nA-->B", {
      id: "mmd-safe-1",
      isDark: false,
      loadMermaid: async () => fakeMermaid,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.svg).toContain("<svg");
      expect(result.svg).toContain("<circle");
      expect(result.svg.toLowerCase()).not.toContain("onload");
      expect(result.svg.toLowerCase()).not.toContain("<script");
    }
  });

  it("returns a safe error result instead of throwing when Mermaid fails to render", async () => {
    const fakeMermaid: MermaidApi = {
      initialize: vi.fn(),
      render: vi.fn(async () => {
        throw new Error("Syntax error in text");
      }),
    };

    const result = await renderMermaidSvg("invalid mermaid %%%", {
      id: "mmd-err-1",
      isDark: false,
      loadMermaid: async () => fakeMermaid,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Syntax error");
    }
  });

  it("returns a safe error result when dynamic import fails", async () => {
    const result = await renderMermaidSvg("graph TD\nA-->B", {
      id: "mmd-load-err",
      isDark: false,
      loadMermaid: async () => {
        throw new Error("Chunk load failed");
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Chunk load failed");
    }
  });
});
