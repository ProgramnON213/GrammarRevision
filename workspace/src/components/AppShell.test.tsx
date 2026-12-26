// @vitest-environment jsdom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "./AppShell";
import { useShellFocusMode } from "@/hooks/useShellFocusMode";

function FocusToggleChild({ active }: { active: boolean }) {
  useShellFocusMode(active);
  return <div data-testid="exam-surface">Nội dung bài thi</div>;
}

function MountSpyFocusChild({
  active,
  onMount,
  onUnmount,
}: {
  active: boolean;
  onMount: () => void;
  onUnmount: () => void;
}) {
  useShellFocusMode(active);
  useEffect(() => {
    onMount();
    return onUnmount;
  }, [onMount, onUnmount]);
  return <div data-testid="spy-surface">Nội dung ổn định</div>;
}

describe("AppShell", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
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

  it("renders standard Zen header with brand title and theme toggle by default", () => {
    act(() => {
      root.render(
        <AppShell>
          <div>Trang chủ</div>
        </AppShell>
      );
    });

    const header = container.querySelector("header");
    expect(header).not.toBeNull();
    expect(header?.textContent).toContain("Đề Thi Trực Tuyến");
    expect(container.textContent).toContain("Trang chủ");

    const themeButton = container.querySelector(
      'button[aria-label*="giao diện"]'
    ) as HTMLButtonElement | null;
    expect(themeButton).not.toBeNull();

    act(() => {
      themeButton?.click();
    });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("collapses outer header when a descendant activates useShellFocusMode(true) and restores on false", () => {
    act(() => {
      root.render(
        <AppShell>
          <FocusToggleChild active={true} />
        </AppShell>
      );
    });

    expect(container.querySelector("header")).toBeNull();
    expect(container.querySelector('[data-testid="exam-surface"]')).not.toBeNull();

    act(() => {
      root.render(
        <AppShell>
          <FocusToggleChild active={false} />
        </AppShell>
      );
    });

    expect(container.querySelector("header")).not.toBeNull();
  });

  it("restores outer header automatically when a focus-mode descendant unmounts", () => {
    act(() => {
      root.render(
        <AppShell>
          <FocusToggleChild active={true} />
        </AppShell>
      );
    });
    expect(container.querySelector("header")).toBeNull();

    act(() => {
      root.render(
        <AppShell>
          <div>Màn hình khác</div>
        </AppShell>
      );
    });
    expect(container.querySelector("header")).not.toBeNull();
  });

  it("is a safe no-op when useShellFocusMode is used outside AppShell", () => {
    expect(() => {
      act(() => {
        root.render(<FocusToggleChild active={true} />);
      });
    }).not.toThrow();
    expect(container.querySelector('[data-testid="exam-surface"]')).not.toBeNull();
  });

  it("preserves child mount identity without unmounting/remounting when focusMode toggles false -> true -> false", () => {
    const onMount = vi.fn();
    const onUnmount = vi.fn();

    act(() => {
      root.render(
        <AppShell>
          <MountSpyFocusChild active={false} onMount={onMount} onUnmount={onUnmount} />
        </AppShell>
      );
    });

    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).toHaveBeenCalledTimes(0);
    expect(container.querySelector("header")).not.toBeNull();

    act(() => {
      root.render(
        <AppShell>
          <MountSpyFocusChild active={true} onMount={onMount} onUnmount={onUnmount} />
        </AppShell>
      );
    });

    expect(container.querySelector("header")).toBeNull();
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).toHaveBeenCalledTimes(0);

    act(() => {
      root.render(
        <AppShell>
          <MountSpyFocusChild active={false} onMount={onMount} onUnmount={onUnmount} />
        </AppShell>
      );
    });

    expect(container.querySelector("header")).not.toBeNull();
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).toHaveBeenCalledTimes(0);
  });
});
