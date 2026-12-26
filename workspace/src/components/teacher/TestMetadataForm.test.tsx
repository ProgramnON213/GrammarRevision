// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TEST_SETTINGS } from "@/utils/testPackage";
import type { TestSettings } from "@/types/test";
import TestMetadataForm from "./TestMetadataForm";

function setControlValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  descriptor?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("TestMetadataForm", () => {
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
  });

  function renderForm(overrides?: {
    title?: string;
    subject?: string;
    description?: string;
    token?: string;
    shareBaseUrl?: string;
    settings?: TestSettings;
    onTitleChange?: (v: string) => void;
    onSubjectChange?: (v: string) => void;
    onDescriptionChange?: (v: string) => void;
    onTokenChange?: (v: string) => void;
    onRegenerateToken?: () => void;
    onShareBaseUrlChange?: (v: string) => void;
    onSettingsChange?: (next: TestSettings) => void;
  }) {
    const props = {
      title: overrides?.title ?? "Kiểm tra giữa kỳ",
      onTitleChange: overrides?.onTitleChange ?? vi.fn(),
      subject: overrides?.subject ?? "Toán",
      onSubjectChange: overrides?.onSubjectChange ?? vi.fn(),
      subjectSuggestions: ["Toán", "Hóa học", "Tiếng Anh", "Tổng hợp"],
      description: overrides?.description ?? "",
      onDescriptionChange: overrides?.onDescriptionChange ?? vi.fn(),
      token: overrides?.token ?? "giua-ky-abcd1234",
      onTokenChange: overrides?.onTokenChange ?? vi.fn(),
      onRegenerateToken: overrides?.onRegenerateToken ?? vi.fn(),
      shareBaseUrl: overrides?.shareBaseUrl ?? "https://example.com/app/",
      onShareBaseUrlChange: overrides?.onShareBaseUrlChange ?? vi.fn(),
      settings: overrides?.settings ?? { ...DEFAULT_TEST_SETTINGS },
      onSettingsChange: overrides?.onSettingsChange ?? vi.fn(),
    };

    act(() => {
      root.render(<TestMetadataForm {...props} />);
    });

    return props;
  }

  it("renders solid Zen --card inputs, --subtle settings tiles, and --focus-ring classes", () => {
    renderForm();

    const titleInput = container.querySelector("#teacher-test-title") as HTMLInputElement;
    const tokenInput = container.querySelector("#teacher-test-token") as HTMLInputElement;
    const descInput = container.querySelector("#teacher-test-description") as HTMLTextAreaElement;

    expect(titleInput).not.toBeNull();
    expect(titleInput.className).toContain("bg-[color:var(--card)]");
    expect(titleInput.className).toContain("--focus-ring");
    expect(titleInput.className).not.toContain("bg-white/75");
    expect(tokenInput.className).toContain("bg-[color:var(--card)]");
    expect(descInput.className).toContain("bg-[color:var(--card)]");

    const datalistOptions = container.querySelectorAll("#teacher-subject-suggestions option");
    expect(datalistOptions).toHaveLength(4);
    expect(container.innerHTML).not.toContain("bg-black/[0.03]");
    expect(container.innerHTML).not.toContain("bg-black/[0.02]");
  });

  it("marks empty title invalid and displays semantic --ok / --bad token status", () => {
    renderForm({ title: "   ", token: "../bad" });

    const titleInput = container.querySelector("#teacher-test-title") as HTMLInputElement;
    const tokenInput = container.querySelector("#teacher-test-token") as HTMLInputElement;
    const tokenStatus = container.querySelector("#teacher-token-status") as HTMLElement;

    expect(titleInput.getAttribute("aria-invalid")).toBe("true");
    expect(tokenInput.getAttribute("aria-invalid")).toBe("true");
    expect(tokenStatus.className).toContain("text-[color:var(--bad)]");
    expect(tokenStatus.textContent).toContain("Dùng 4–64 ký tự");

    renderForm({ title: "Đề hợp lệ", token: "de-hop-le-1234" });
    const validTitle = container.querySelector("#teacher-test-title") as HTMLInputElement;
    const validToken = container.querySelector("#teacher-test-token") as HTMLInputElement;
    const validStatus = container.querySelector("#teacher-token-status") as HTMLElement;

    expect(validTitle.getAttribute("aria-invalid")).toBe("false");
    expect(validToken.getAttribute("aria-invalid")).toBe("false");
    expect(validStatus.className).toContain("text-[color:var(--ok)]");
    expect(validStatus.textContent).toContain("Mã hợp lệ");
  });

  it("invokes metadata and regenerate callbacks on user input", () => {
    const onTitleChange = vi.fn();
    const onSubjectChange = vi.fn();
    const onDescriptionChange = vi.fn();
    const onTokenChange = vi.fn();
    const onRegenerateToken = vi.fn();
    const onShareBaseUrlChange = vi.fn();

    renderForm({
      onTitleChange,
      onSubjectChange,
      onDescriptionChange,
      onTokenChange,
      onRegenerateToken,
      onShareBaseUrlChange,
    });

    act(() => {
      setControlValue(container.querySelector("#teacher-test-title") as HTMLInputElement, "Đề mới");
      setControlValue(
        container.querySelector("#teacher-test-subject") as HTMLInputElement,
        "Hóa học"
      );
      setControlValue(
        container.querySelector("#teacher-test-description") as HTMLTextAreaElement,
        "Hướng dẫn mới"
      );
      setControlValue(
        container.querySelector("#teacher-test-token") as HTMLInputElement,
        "token-moi-99"
      );
      setControlValue(
        container.querySelector("#teacher-share-base-url") as HTMLInputElement,
        "https://school.edu.vn/"
      );
    });

    expect(onTitleChange).toHaveBeenCalledWith("Đề mới");
    expect(onSubjectChange).toHaveBeenCalledWith("Hóa học");
    expect(onDescriptionChange).toHaveBeenCalledWith("Hướng dẫn mới");
    expect(onTokenChange).toHaveBeenCalledWith("token-moi-99");
    expect(onShareBaseUrlChange).toHaveBeenCalledWith("https://school.edu.vn/");

    const regenBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Tạo mã mới")
    );
    act(() => {
      regenBtn?.click();
    });
    expect(onRegenerateToken).toHaveBeenCalledTimes(1);
  });

  it("toggles timed mode and clamps timeLimitMinutes between 1 and 300 on blur", () => {
    const onSettingsChange = vi.fn();
    renderForm({
      settings: { ...DEFAULT_TEST_SETTINGS, timeLimitMinutes: null },
      onSettingsChange,
    });

    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    const timedCheckbox = checkboxes[0] as HTMLInputElement;
    expect(timedCheckbox.checked).toBe(false);

    act(() => {
      timedCheckbox.click();
    });
    expect(onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ timeLimitMinutes: 15 })
    );

    // Re-render in timed mode
    onSettingsChange.mockClear();
    renderForm({
      settings: { ...DEFAULT_TEST_SETTINGS, timeLimitMinutes: 20 },
      onSettingsChange,
    });

    const minutesInput = container.querySelector("#teacher-time-limit") as HTMLInputElement;
    expect(minutesInput).not.toBeNull();
    expect(minutesInput.value).toBe("20");

    // Valid intermediate input calls onSettingsChange immediately
    act(() => {
      setControlValue(minutesInput, "45");
    });
    expect(onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ timeLimitMinutes: 45 })
    );

    // Out-of-range > 300 does not emit immediately, clamps to 300 on blur
    onSettingsChange.mockClear();
    act(() => {
      setControlValue(minutesInput, "999");
    });
    expect(onSettingsChange).not.toHaveBeenCalled();

    act(() => {
      minutesInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(minutesInput.value).toBe("300");
    expect(onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ timeLimitMinutes: 300 })
    );

    // Out-of-range < 1 clamps to 1 on blur
    onSettingsChange.mockClear();
    act(() => {
      setControlValue(minutesInput, "0");
    });
    act(() => {
      minutesInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(minutesInput.value).toBe("1");
    expect(onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ timeLimitMinutes: 1 })
    );
  });

  it("toggles boolean settings options", () => {
    const onSettingsChange = vi.fn();
    renderForm({
      settings: { ...DEFAULT_TEST_SETTINGS },
      onSettingsChange,
    });

    const checkboxes = Array.from(
      container.querySelectorAll('input[type="checkbox"]')
    ) as HTMLInputElement[];
    // Index 0 is timed toggle; 1..5 are the 5 boolean settings
    expect(checkboxes).toHaveLength(6);

    act(() => {
      checkboxes[1].click(); // shuffleQuestions -> true
    });
    expect(onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ shuffleQuestions: true })
    );

    act(() => {
      checkboxes[5].click(); // requireStudentName -> true
    });
    expect(onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({ requireStudentName: true })
    );
  });
});
