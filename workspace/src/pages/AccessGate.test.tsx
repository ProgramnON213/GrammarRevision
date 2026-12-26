// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import AccessGate from "./AccessGate";

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("AccessGate", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    window.location.hash = "#/";
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    window.location.hash = "#/";
  });

  it("renders Zen solid input and >=44px touch targets without legacy translucent classes", () => {
    act(() => {
      root.render(<AccessGate />);
    });

    const heading = container.querySelector("h1");
    expect(heading?.textContent).toContain("Mở bài kiểm tra");

    const input = container.querySelector("#test-code-input") as HTMLInputElement | null;
    const submitBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement | null;
    expect(input).not.toBeNull();
    expect(submitBtn).not.toBeNull();

    expect(input?.className).toContain("min-h-[44px]");
    expect(input?.className).toContain("var(--focus-ring)");
    expect(input?.className).not.toContain("bg-white/75");
    expect(submitBtn?.className).toContain("min-h-[44px]");
    expect(container.innerHTML).not.toContain("bg-black/5");
  });

  it("shows accessible alert with aria-invalid on invalid input and clears on edit", () => {
    act(() => {
      root.render(<AccessGate />);
    });

    const input = container.querySelector("#test-code-input") as HTMLInputElement;
    const form = container.querySelector("form") as HTMLFormElement;

    act(() => {
      setNativeInputValue(input, "ab");
    });

    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain("Vui lòng nhập mã đề hợp lệ");
    expect(alert?.className).toContain("var(--bad)");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("test-code-error");
    expect(window.location.hash).toBe("#/");

    act(() => {
      setNativeInputValue(input, "sample");
    });

    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it("navigates to #/t/<token> when given a valid token or shareable URL", () => {
    act(() => {
      root.render(<AccessGate />);
    });

    const input = container.querySelector("#test-code-input") as HTMLInputElement;
    const form = container.querySelector("form") as HTMLFormElement;

    act(() => {
      setNativeInputValue(input, "https://teacher.example.edu/app/#/t/sample-multi-subject");
    });

    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(window.location.hash).toBe("#/t/sample-multi-subject");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
