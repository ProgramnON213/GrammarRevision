// @vitest-environment jsdom
import { act, createRef, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useModalDialog } from "./useModalDialog";

function TestDialog({
  isOpen,
  onClose,
  useInitialFocus = false,
  returnFocusRef,
  empty = false,
}: {
  isOpen: boolean;
  onClose?: () => void;
  useInitialFocus?: boolean;
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
  empty?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useModalDialog({
    isOpen,
    dialogRef,
    initialFocusRef: useInitialFocus ? closeBtnRef : undefined,
    returnFocusRef,
    onClose,
  });

  if (!isOpen) return null;

  return (
    <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true">
      {!empty && (
        <>
          <button ref={closeBtnRef} type="button">
            Close
          </button>
          <button type="button" disabled>
            Disabled
          </button>
          <button type="button">Confirm</button>
        </>
      )}
    </div>
  );
}

describe("useModalDialog", () => {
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

  it("focuses initialFocusRef or dialogRef, traps Tab skipping disabled controls, and closes on Escape", () => {
    const onClose = vi.fn();
    act(() => {
      root.render(<TestDialog isOpen={true} onClose={onClose} useInitialFocus={true} />);
    });

    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>("button"));
    const closeBtn = buttons[0];
    const confirmBtn = buttons[2];
    expect(document.activeElement).toBe(closeBtn);

    // Tab from last enabled button wraps to first enabled button
    act(() => {
      confirmBtn.focus();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    });
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first enabled button wraps to last enabled button (skipping disabled)
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true })
      );
    });
    expect(document.activeElement).toBe(confirmBtn);

    // Escape triggers onClose
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("restores focus to previous activeElement or returnFocusRef only while connected", () => {
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();

    const triggerRef = createRef<HTMLButtonElement>();
    (triggerRef as { current: HTMLButtonElement | null }).current = trigger;

    act(() => {
      root.render(<TestDialog isOpen={true} onClose={vi.fn()} returnFocusRef={triggerRef} />);
    });
    expect(document.activeElement).not.toBe(trigger);

    act(() => {
      root.render(<TestDialog isOpen={false} onClose={vi.fn()} returnFocusRef={triggerRef} />);
    });
    expect(document.activeElement).toBe(trigger);

    // Detached trigger must not steal focus from another active element
    const other = document.createElement("button");
    document.body.appendChild(other);
    act(() => {
      root.render(<TestDialog isOpen={true} onClose={vi.fn()} returnFocusRef={triggerRef} />);
    });
    trigger.remove();
    other.focus();
    act(() => {
      root.unmount();
    });
    expect(document.activeElement).toBe(other);
    other.remove();
  });

  it("preserves current focus when onClose callback identity changes while open", () => {
    const firstClose = vi.fn();
    const secondClose = vi.fn();

    act(() => {
      root.render(<TestDialog isOpen={true} onClose={firstClose} />);
    });

    const confirmBtn = Array.from(container.querySelectorAll<HTMLButtonElement>("button"))[2];
    act(() => {
      confirmBtn.focus();
    });

    act(() => {
      root.render(<TestDialog isOpen={true} onClose={secondClose} />);
    });
    expect(document.activeElement).toBe(confirmBtn);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);
  });

  it("prevents Tab escape when dialog contains no focusable descendants", () => {
    act(() => {
      root.render(<TestDialog isOpen={true} onClose={vi.fn()} empty={true} />);
    });

    const tabEvent = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(tabEvent);
    });
    expect(tabEvent.defaultPrevented).toBe(true);
  });
});
