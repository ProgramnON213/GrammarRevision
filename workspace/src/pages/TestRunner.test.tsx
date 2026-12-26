// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "@/components/AppShell";
import { useExamStore } from "@/stores/useExamStore";
import TestRunner from "./TestRunner";

function createTimedTestPayload(timeLimitMinutes: number | null = 10) {
  return {
    version: 2,
    token: "runner-ui-test",
    title: "Kiểm tra phím tắt & hẹn giờ",
    subject: "Toán",
    settings: {
      timeLimitMinutes,
      shuffleQuestions: false,
      shuffleOptions: false,
      showExplanations: true,
      allowRetake: true,
      requireStudentName: false,
    },
    questions: [
      {
        type: "mcq",
        category: "Số học",
        subcategory: "Cơ bản",
        question: "Giá trị $1 + 1$ bằng?",
        options: ["1", "2", "3"],
        correctAnswer: "2",
        explanation: "1 + 1 = 2.",
      },
      {
        type: "mcq",
        category: "Số học",
        subcategory: "Cơ bản",
        question: "Giá trị $2 + 2$ bằng?",
        options: ["3", "4", "5"],
        correctAnswer: "4",
        explanation: "2 + 2 = 4.",
      },
    ],
  };
}

describe("TestRunner UI interactions", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    useExamStore.getState().reset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    useExamStore.getState().reset();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("handles keyboard shortcuts (1-9, F, ArrowRight/ArrowLeft) and pauses them during submit dialog", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => createTimedTestPayload(null),
      })
    );

    await act(async () => {
      root.render(<TestRunner token="runner-ui-test" />);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    // Start exam from intro form
    const startBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Bắt đầu làm bài")
    );
    expect(startBtn).toBeDefined();
    await act(async () => {
      startBtn?.click();
    });

    expect(useExamStore.getState().phase).toBe("taking");
    const [q1, q2] = useExamStore.getState().questionOrder;

    // Press "2" to select the second option ("2"), "f" to flag, "ArrowRight" to move to question 2
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "f", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });

    expect(useExamStore.getState().answers[q1]).toEqual({ type: "mcq", selected: "2" });
    expect(useExamStore.getState().flaggedIds).toEqual([q1]);
    expect(useExamStore.getState().currentIndex).toBe(1);

    // Open submit confirmation dialog and confirm shortcuts are ignored while modal is open
    const submitTrigger = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Nộp bài")
    );
    await act(async () => {
      submitTrigger?.click();
    });
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(useExamStore.getState().answers[q2]).toBeUndefined();
    expect(useExamStore.getState().currentIndex).toBe(1);

    // Pressing Escape closes the dialog, then ArrowLeft navigates back to question 1
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(useExamStore.getState().currentIndex).toBe(0);
  });

  it("auto-submits with timeout reason and renders scorecard when countdown expires", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T10:00:00.000Z"));

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => createTimedTestPayload(1),
      })
    );

    await act(async () => {
      root.render(<TestRunner token="runner-ui-test" />);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const startBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Bắt đầu làm bài")
    );
    await act(async () => {
      startBtn?.click();
    });

    expect(useExamStore.getState().phase).toBe("taking");

    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });

    expect(useExamStore.getState().phase).toBe("submitted");
    expect(useExamStore.getState().result?.submitReason).toBe("timeout");
    expect(container.textContent).toContain("Tự động nộp khi hết giờ");
  });

  it("activates AppShell focus mode, renders sticky chrome + ProgressBar, and gates shortcuts while QuestionPalette drawer is open", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => createTimedTestPayload(10),
      })
    );

    await act(async () => {
      root.render(
        <AppShell>
          <TestRunner token="runner-ui-test" />
        </AppShell>
      );
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    // Intro keeps outer AppShell header visible
    expect(container.querySelector("header.no-print")?.textContent).toContain(
      "Đề Thi Trực Tuyến"
    );

    const startBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Bắt đầu làm bài")
    );
    await act(async () => {
      startBtn?.click();
    });

    expect(useExamStore.getState().phase).toBe("taking");
    // Outer AppShell header collapsed in Focus Mode; TestRunner renders unified sticky top bar
    expect(container.querySelector("header.no-print")).toBeNull();
    expect(container.textContent).not.toContain("Đề Thi Trực Tuyến");

    // Flex min-h-screen flex-col + sticky top bar + ProgressBar + centered max-w-3xl + sticky bottom dock
    const layoutRoot = container.querySelector(".flex.min-h-screen.flex-col");
    expect(layoutRoot).not.toBeNull();
    expect(container.querySelector(".sticky.top-0")).not.toBeNull();
    expect(container.querySelector(".sticky.bottom-0")).not.toBeNull();
    expect(container.querySelector(".flex-1 .max-w-3xl, .max-w-3xl.flex-1")).not.toBeNull();

    const progressBar = container.querySelector('[role="progressbar"]');
    expect(progressBar).not.toBeNull();
    expect(progressBar?.getAttribute("aria-valuemax")).toBe("2");

    // Subtle metadata eyebrow
    expect(container.textContent).toContain("Câu 1 / 2 · Trắc nghiệm · 1 điểm");

    // Dock drawer trigger
    const drawerTrigger = container.querySelector(
      'button[aria-controls="question-palette-drawer"]'
    ) as HTMLButtonElement | null;
    expect(drawerTrigger).not.toBeNull();
    expect(drawerTrigger?.getAttribute("aria-expanded")).toBe("false");
    expect(drawerTrigger?.textContent).toContain("Câu 1/2 · Danh sách");

    // Open drawer
    await act(async () => {
      drawerTrigger?.click();
    });

    expect(drawerTrigger?.getAttribute("aria-expanded")).toBe("true");
    const drawer = container.querySelector('#question-palette-drawer[role="dialog"]');
    expect(drawer).not.toBeNull();

    // Shortcuts MUST be ignored while drawer is open
    const [q1] = useExamStore.getState().questionOrder;
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "f", bubbles: true }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(useExamStore.getState().answers[q1]).toBeUndefined();
    expect(useExamStore.getState().flaggedIds).toEqual([]);
    expect(useExamStore.getState().currentIndex).toBe(0);

    // Escape closes drawer and restores focus to dock trigger
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(container.querySelector("#question-palette-drawer")).toBeNull();
    expect(drawerTrigger?.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(drawerTrigger);

    // Reopen drawer and click tile 2 to navigate & close
    await act(async () => {
      drawerTrigger?.click();
    });
    const tile2 = container.querySelector(
      '#question-palette-drawer button[aria-label*="Câu 2"]'
    ) as HTMLButtonElement;
    await act(async () => {
      tile2.click();
    });
    expect(useExamStore.getState().currentIndex).toBe(1);
    expect(container.querySelector("#question-palette-drawer")).toBeNull();

    // Last question shows "Kiểm tra & Nộp bài"
    expect(container.textContent).toContain("Kiểm tra & Nộp bài");

    // Submitting restores outer AppShell header
    const submitBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Nộp bài")
    );
    await act(async () => {
      submitBtn?.click();
    });
    const confirmBtn = Array.from(
      container.querySelectorAll('[role="dialog"] button')
    ).find((btn) => btn.textContent?.trim() === "Nộp bài") as HTMLButtonElement;
    await act(async () => {
      confirmBtn.click();
    });

    expect(useExamStore.getState().phase).toBe("submitted");
    expect(container.querySelector("header.no-print")?.textContent).toContain(
      "Đề Thi Trực Tuyến"
    );
  });

  it("closes QuestionPalette drawer cleanly when countdown expires", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T10:00:00.000Z"));

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => createTimedTestPayload(1),
      })
    );

    await act(async () => {
      root.render(
        <AppShell>
          <TestRunner token="runner-ui-test" />
        </AppShell>
      );
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const startBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Bắt đầu làm bài")
    );
    await act(async () => {
      startBtn?.click();
    });

    const drawerTrigger = container.querySelector(
      'button[aria-controls="question-palette-drawer"]'
    ) as HTMLButtonElement | null;
    await act(async () => {
      drawerTrigger?.click();
    });
    expect(container.querySelector("#question-palette-drawer")).not.toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });

    expect(useExamStore.getState().phase).toBe("submitted");
    expect(container.querySelector("#question-palette-drawer")).toBeNull();
    expect(container.textContent).toContain("Tự động nộp khi hết giờ");
    expect(container.querySelector("header.no-print")?.textContent).toContain(
      "Đề Thi Trực Tuyến"
    );
  });
});
