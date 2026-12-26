// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SubmitConfirmDialog from "./SubmitConfirmDialog";

describe("SubmitConfirmDialog", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("traps Tab and Shift+Tab focus within the open dialog", () => {
    act(() => {
      root.render(
        <SubmitConfirmDialog
          isOpen={true}
          totalQuestions={5}
          completedCount={3}
          partialCount={1}
          flaggedCount={1}
          onCancel={vi.fn()}
          onConfirm={vi.fn()}
        />
      );
    });

    const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.contains(document.activeElement)).toBe(true);

    const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button"));
    expect(buttons).toHaveLength(2);
    const [cancelBtn, confirmBtn] = buttons;

    // Tab from last button wraps to first button
    act(() => {
      confirmBtn.focus();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    });
    expect(document.activeElement).toBe(cancelBtn);

    // Shift+Tab from first button wraps to last button
    act(() => {
      cancelBtn.focus();
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true })
      );
    });
    expect(document.activeElement).toBe(confirmBtn);
  });

  it("calls onCancel on Escape and restores focus to triggering button when closed", () => {
    const triggerBtn = document.createElement("button");
    triggerBtn.textContent = "Nộp bài";
    document.body.appendChild(triggerBtn);
    triggerBtn.focus();
    expect(document.activeElement).toBe(triggerBtn);

    const onCancel = vi.fn();

    act(() => {
      root.render(
        <SubmitConfirmDialog
          isOpen={true}
          totalQuestions={4}
          completedCount={4}
          partialCount={0}
          flaggedCount={0}
          onCancel={onCancel}
          onConfirm={vi.fn()}
        />
      );
    });

    const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.contains(document.activeElement)).toBe(true);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onCancel).toHaveBeenCalledTimes(1);

    act(() => {
      root.render(
        <SubmitConfirmDialog
          isOpen={false}
          totalQuestions={4}
          completedCount={4}
          partialCount={0}
          flaggedCount={0}
          onCancel={onCancel}
          onConfirm={vi.fn()}
        />
      );
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(triggerBtn);

    triggerBtn.remove();
  });

  it("does not steal focus from the currently focused button when onCancel identity changes while open", () => {
    const onCancel1 = vi.fn();
    const onCancel2 = vi.fn();

    act(() => {
      root.render(
        <SubmitConfirmDialog
          isOpen={true}
          totalQuestions={4}
          completedCount={4}
          partialCount={0}
          flaggedCount={0}
          onCancel={onCancel1}
          onConfirm={vi.fn()}
        />
      );
    });

    const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
    const confirmBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button")).find(
      (btn) => btn.textContent?.trim() === "Nộp bài"
    ) as HTMLButtonElement;
    expect(confirmBtn).toBeDefined();

    act(() => {
      confirmBtn.focus();
    });
    expect(document.activeElement).toBe(confirmBtn);

    // Re-render with a fresh onCancel callback while isOpen remains true
    act(() => {
      root.render(
        <SubmitConfirmDialog
          isOpen={true}
          totalQuestions={4}
          completedCount={4}
          partialCount={0}
          flaggedCount={0}
          onCancel={onCancel2}
          onConfirm={vi.fn()}
        />
      );
    });

    expect(document.activeElement).toBe(confirmBtn);

    // Escape invokes the latest onCancel2 callback
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onCancel1).not.toHaveBeenCalled();
    expect(onCancel2).toHaveBeenCalledTimes(1);
  });
});
