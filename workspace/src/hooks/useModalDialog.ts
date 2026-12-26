import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export type UseModalDialogOptions = {
  isOpen: boolean;
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  onClose?: () => void;
};

/**
 * Manages modal dialog keyboard accessibility:
 * - Moves focus into the dialog on open (`initialFocusRef` or `dialogRef`)
 * - Traps `Tab` / `Shift+Tab` within focusable descendants (jsdom-safe, no `offsetParent`)
 * - Closes on `Escape` via a ref-stabilized callback so re-renders never steal focus
 * - Restores focus on close/unmount only when the target element is still in the DOM
 */
export function useModalDialog({
  isOpen,
  dialogRef,
  initialFocusRef,
  returnFocusRef,
  onClose,
}: UseModalDialogOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const previousFocus =
      !returnFocusRef && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTarget = initialFocusRef?.current ?? dialogRef.current;
    focusTarget?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && onCloseRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && onCloseRef.current && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter(
          (el) =>
            !el.hasAttribute("disabled") &&
            el.getAttribute("aria-hidden") !== "true" &&
            el.tabIndex >= 0
        );

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement;

        if (event.shiftKey) {
          if (activeEl === first || !dialogRef.current.contains(activeEl)) {
            event.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !dialogRef.current.contains(activeEl)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    const explicitReturnRef = returnFocusRef;
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      const restoreTarget = explicitReturnRef ? explicitReturnRef.current : previousFocus;
      if (restoreTarget && document.contains(restoreTarget)) {
        restoreTarget.focus();
      }
    };
  }, [isOpen, dialogRef, initialFocusRef, returnFocusRef]);
}
