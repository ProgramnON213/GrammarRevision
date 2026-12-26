// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LoadedTest } from "@/types/test";
import ExamIntro from "./ExamIntro";

function createTestFixture(overrides?: {
  subject?: string;
  description?: string;
  timeLimitMinutes?: number | null;
  showExplanations?: boolean;
  allowRetake?: boolean;
  requireStudentName?: boolean;
  includeMoet4?: boolean;
}): LoadedTest {
  const questions: LoadedTest["questions"] = [
    {
      id: "q_1",
      question: {
        type: "mcq",
        subject: "Toán",
        category: "Đại số",
        subcategory: "Cơ bản",
        question: "Giá trị $1 + 1$ là?",
        options: ["1", "2", "3", "4"],
        correctAnswer: "2",
        explanation: "1 + 1 = 2.",
        points: 1,
      },
    },
    {
      id: "q_2",
      question: {
        type: "multi_select",
        subject: "Toán",
        category: "Hình học",
        subcategory: "Cơ bản",
        question: "Chọn các số chẵn:",
        options: ["1", "2", "3", "4"],
        correctAnswers: ["2", "4"],
        explanation: "2 và 4 là số chẵn.",
        points: 1.5,
      },
    },
  ];

  if (overrides?.includeMoet4 ?? true) {
    questions.push({
      id: "q_3",
      question: {
        type: "true_false",
        subject: "Hóa học",
        category: "Ester",
        subcategory: "Tính chất",
        question: "Xét các nhận định sau:",
        statements: [
          { id: "a", text: "Ý a", correct: true },
          { id: "b", text: "Ý b", correct: false },
          { id: "c", text: "Ý c", correct: true },
          { id: "d", text: "Ý d", correct: false },
        ],
        explanation: "Giải thích.",
        points: 1,
      },
    });
  }

  return {
    version: 2,
    token: "intro-test",
    title: "Đề Ôn Tập Tổng Hợp",
    subject: overrides?.subject ?? "Tổng hợp",
    description: overrides?.description ?? "Mô tả đề thi thử.",
    createdAt: "2026-12-20T00:00:00.000Z",
    settings: {
      timeLimitMinutes:
        overrides && "timeLimitMinutes" in overrides ? overrides.timeLimitMinutes ?? null : 30,
      shuffleQuestions: false,
      shuffleOptions: false,
      showExplanations: overrides?.showExplanations ?? true,
      allowRetake: overrides?.allowRetake ?? true,
      requireStudentName: overrides?.requireStudentName ?? true,
    },
    questions,
  };
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("ExamIntro", () => {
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

  it("renders at most 1 subject Pill and a 2x2 / 4-col stat grid instead of a 6-pill wall", () => {
    const test = createTestFixture({
      subject: "Tổng hợp",
      timeLimitMinutes: 45,
      showExplanations: true,
      allowRetake: false,
      includeMoet4: true,
    });

    act(() => {
      root.render(<ExamIntro test={test} initialStudentName="" onStart={() => true} />);
    });

    // At most 1 Pill (subject pill above h1)
    const pills = container.querySelectorAll("span.rounded-full");
    expect(pills.length).toBe(1);
    expect(pills[0]?.textContent).toContain("Tổng hợp");

    // 4-stat grid
    const statGrid = container.querySelector(".grid.grid-cols-2");
    expect(statGrid).not.toBeNull();
    expect(statGrid?.className).toContain("sm:grid-cols-4");
    const gridText = statGrid?.textContent ?? "";
    expect(gridText).toContain("Số câu hỏi");
    expect(gridText).toContain("3 câu");
    expect(gridText).toContain("Tổng điểm");
    expect(gridText).toContain("3.5 điểm");
    expect(gridText).toContain("Thời gian");
    expect(gridText).toContain("45 phút");
    expect(gridText).toContain("Chế độ xem lại");
    expect(gridText).toContain("Có lời giải");
    expect(gridText).toContain("Chỉ làm 1 lần");

    // Updated rules copy (drawer-based, not "bên cạnh")
    expect(container.textContent).toContain("bằng bảng danh sách câu hỏi");
    expect(container.textContent).not.toContain("bên cạnh");
  });

  it("renders 0 pills when subject is empty and toggles MOET 2025 notice based on 4-statement true_false", () => {
    const testNoSubjectNoMoet = createTestFixture({
      subject: "",
      timeLimitMinutes: null,
      showExplanations: false,
      allowRetake: true,
      includeMoet4: false,
    });

    act(() => {
      root.render(
        <ExamIntro test={testNoSubjectNoMoet} initialStudentName="" onStart={() => true} />
      );
    });

    expect(container.querySelectorAll("span.rounded-full").length).toBe(0);
    expect(container.textContent).toContain("Không giới hạn");
    expect(container.textContent).toContain("Chỉ xem điểm");
    expect(container.textContent).toContain("Cho phép làm lại");
    expect(container.textContent).not.toContain("Bộ GD&ĐT 2025");

    const testWithMoet = createTestFixture({ includeMoet4: true });
    act(() => {
      root.render(<ExamIntro test={testWithMoet} initialStudentName="" onStart={() => true} />);
    });
    expect(container.textContent).toContain("Bộ GD&ĐT 2025");
  });

  it("validates required student name with role=alert and aria-invalid before starting", () => {
    const onStart = vi.fn((name: string) => name.trim().length > 0);
    const test = createTestFixture({ requireStudentName: true });

    act(() => {
      root.render(<ExamIntro test={test} initialStudentName="" onStart={onStart} />);
    });

    const form = container.querySelector("form") as HTMLFormElement;
    const input = container.querySelector("#student-name-input") as HTMLInputElement;
    expect(input).not.toBeNull();
    expect(input.className).toContain("min-h-[44px]");
    expect(input.className).toContain("var(--focus-ring)");
    expect(input.className).not.toContain("bg-white/75");

    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(onStart).toHaveBeenCalledWith("");
    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert?.className).toContain("var(--bad)");
    expect(input.getAttribute("aria-invalid")).toBe("true");

    act(() => {
      setNativeInputValue(input, "Nguyễn Minh Anh");
    });

    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(input.getAttribute("aria-invalid")).toBe("false");

    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(onStart).toHaveBeenLastCalledWith("Nguyễn Minh Anh");
  });
});
