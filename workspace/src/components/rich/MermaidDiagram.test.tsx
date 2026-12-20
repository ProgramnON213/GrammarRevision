// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MermaidRenderResult } from "@/utils/mermaidRenderer";

const renderMermaidSvgMock = vi.fn<
  (code: string, options: { id: string; isDark: boolean }) => Promise<MermaidRenderResult>
>();

vi.mock("@/utils/mermaidRenderer", () => ({
  renderMermaidSvg: (code: string, options: { id: string; isDark: boolean }) =>
    renderMermaidSvgMock(code, options),
}));

import { MermaidDiagram } from "./MermaidDiagram";

async function flushMicrotasks(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("MermaidDiagram component", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    document.documentElement.classList.remove("dark");
    renderMermaidSvgMock.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    document.documentElement.classList.remove("dark");
  });

  it("re-renders with dark theme when html.dark class toggles", async () => {
    renderMermaidSvgMock.mockImplementation(async (_code, options) => ({
      ok: true,
      svg: `<svg data-theme="${options.isDark ? "dark" : "light"}"></svg>`,
    }));

    await act(async () => {
      root.render(<MermaidDiagram code={"graph TD\nA-->B"} />);
    });
    await flushMicrotasks();

    expect(renderMermaidSvgMock).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toContain('data-theme="light"');

    await act(async () => {
      document.documentElement.classList.add("dark");
      await Promise.resolve();
    });
    await flushMicrotasks();

    expect(renderMermaidSvgMock).toHaveBeenCalledTimes(2);
    expect(renderMermaidSvgMock).toHaveBeenLastCalledWith(
      "graph TD\nA-->B",
      expect.objectContaining({ isDark: true })
    );
    expect(container.innerHTML).toContain('data-theme="dark"');
  });

  it("ignores late render results after unmounting", async () => {
    let resolveRender: ((value: MermaidRenderResult) => void) | null = null;
    renderMermaidSvgMock.mockImplementation(
      () =>
        new Promise<MermaidRenderResult>((resolve) => {
          resolveRender = resolve;
        })
    );

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await act(async () => {
        root.render(<MermaidDiagram code="graph LR\nA-->B" />);
      });
      expect(container.textContent).toContain("Đang tải sơ đồ...");

      await act(async () => {
        root.unmount();
      });

      await act(async () => {
        resolveRender?.({ ok: true, svg: "<svg></svg>" });
        await Promise.resolve();
      });

      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });
});
