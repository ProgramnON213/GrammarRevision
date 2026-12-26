// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { McqQuestion, MultiSelectQuestion, TrueFalseQuestion } from "@/types/grammar";
import QuestionAnswerInput from "./QuestionAnswerInput";

const MCQ_10_OPTIONS: McqQuestion = {
  type: "mcq",
  subject: "Toán",
  category: "Số học",
  subcategory: "Cơ bản",
  question: "Chọn số 2:",
  options: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
  correctAnswer: "2",
  explanation: "Đáp án là 2.",
};

const MULTI_QUESTION: MultiSelectQuestion = {
  type: "multi_select",
  subject: "Toán",
  category: "Hàm số",
  subcategory: "Cực trị",
  question: "Chọn các khẳng định đúng:",
  options: ["Ý 1", "Ý 2", "Ý 3", "Ý 4", "Ý 5", "Ý 6", "Ý 7", "Ý 8", "Ý 9", "Ý 10"],
  correctAnswers: ["Ý 1", "Ý 3"],
  explanation: "Ý 1 và Ý 3 đúng.",
};

const TRUE_FALSE_QUESTION: TrueFalseQuestion = {
  type: "true_false",
  subject: "Hóa học",
  category: "Ester",
  subcategory: "Cân bằng",
  question: "Xét các mệnh đề sau:",
  statements: [
    { id: "a", text: "Mệnh đề a", correct: true },
    { id: "b", text: "Mệnh đề b", correct: false },
    { id: "c", text: "Mệnh đề c", correct: true },
    { id: "d", text: "Mệnh đề d", correct: false },
  ],
  explanation: "Giải thích.",
};

describe("QuestionAnswerInput", () => {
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

  it("renders MCQ radiogroup with accented selection, >=48px targets, and <kbd> keycaps only for optIdx < 9", () => {
    const onSelectMcq = vi.fn();

    act(() => {
      root.render(
        <QuestionAnswerInput
          questionId="q_mcq"
          questionNumber={1}
          question={MCQ_10_OPTIONS}
          options={MCQ_10_OPTIONS.options}
          answer={{ type: "mcq", selected: "2" }}
          onSelectMcq={onSelectMcq}
          onToggleMultiSelect={vi.fn()}
          onSetTrueFalse={vi.fn()}
        />
      );
    });

    const group = container.querySelector('[role="radiogroup"]');
    expect(group).not.toBeNull();

    const radios = Array.from(container.querySelectorAll('[role="radio"]')) as HTMLButtonElement[];
    expect(radios).toHaveLength(10);
    expect(radios[1].getAttribute("aria-checked")).toBe("true");
    expect(radios[0].getAttribute("aria-checked")).toBe("false");

    expect(radios[1].className).toContain("min-h-[48px]");
    expect(radios[1].className).toContain("var(--accent-soft)");
    expect(radios[1].className).toContain("var(--accent)");
    expect(radios[1].className).toContain("var(--focus-ring)");
    expect(radios[0].className).toContain("var(--card)");

    // <kbd> keycaps rendered ONLY for optIdx < 9 (1..9)
    const kbds = Array.from(container.querySelectorAll("kbd"));
    expect(kbds).toHaveLength(9);
    expect(kbds.map((k) => k.textContent)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    for (const kbd of kbds) {
      expect(kbd.getAttribute("aria-hidden")).toBe("true");
      expect(kbd.className).toContain("hidden");
      expect(kbd.className).toContain("sm:inline-flex");
    }
    expect(radios[9].querySelector("kbd")).toBeNull();

    act(() => {
      radios[2].click();
    });
    expect(onSelectMcq).toHaveBeenCalledWith("3");
  });

  it("renders Multi-Select group/checkboxes with accented styles and <kbd> keycaps only for optIdx < 9", () => {
    const onToggleMultiSelect = vi.fn();

    act(() => {
      root.render(
        <QuestionAnswerInput
          questionId="q_multi"
          questionNumber={2}
          question={MULTI_QUESTION}
          options={MULTI_QUESTION.options}
          answer={{ type: "multi_select", selected: ["Ý 1", "Ý 3"] }}
          onSelectMcq={vi.fn()}
          onToggleMultiSelect={onToggleMultiSelect}
          onSetTrueFalse={vi.fn()}
        />
      );
    });

    const group = container.querySelector('[role="group"]');
    expect(group).not.toBeNull();
    expect(container.textContent).toContain("Đã chọn 2 đáp án");

    const checkboxes = Array.from(
      container.querySelectorAll('[role="checkbox"]')
    ) as HTMLButtonElement[];
    expect(checkboxes).toHaveLength(10);
    expect(checkboxes[0].getAttribute("aria-checked")).toBe("true");
    expect(checkboxes[1].getAttribute("aria-checked")).toBe("false");
    expect(checkboxes[2].getAttribute("aria-checked")).toBe("true");

    expect(checkboxes[0].className).toContain("min-h-[48px]");
    expect(checkboxes[0].className).toContain("var(--accent-soft)");
    expect(checkboxes[0].className).toContain("var(--accent)");

    const kbds = Array.from(container.querySelectorAll("kbd"));
    expect(kbds).toHaveLength(9);
    expect(checkboxes[9].querySelector("kbd")).toBeNull();

    act(() => {
      checkboxes[1].click();
    });
    expect(onToggleMultiSelect).toHaveBeenCalledWith("Ý 2");
  });

  it("renders Vietnamese true_false with canonical a/b/c/d order and Emerald/Rose semantic toggles", () => {
    const onSetTrueFalse = vi.fn();

    act(() => {
      root.render(
        <QuestionAnswerInput
          questionId="q_tf"
          questionNumber={3}
          question={TRUE_FALSE_QUESTION}
          options={[]}
          answer={{ type: "true_false", responses: { a: true, b: false } }}
          onSelectMcq={vi.fn()}
          onToggleMultiSelect={vi.fn()}
          onSetTrueFalse={onSetTrueFalse}
        />
      );
    });

    expect(container.textContent).toContain("Đã chọn 2 / 4 ý");

    const groups = Array.from(container.querySelectorAll('[role="radiogroup"]'));
    expect(groups).toHaveLength(4);
    expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual([
      "Mệnh đề a",
      "Mệnh đề b",
      "Mệnh đề c",
      "Mệnh đề d",
    ]);

    // Statement a selected True -> Emerald solid + ok-soft row tint + Check svg
    const trueBtnA = container.querySelector(
      'button[aria-label="Mệnh đề a: Đúng"]'
    ) as HTMLButtonElement;
    const falseBtnA = container.querySelector(
      'button[aria-label="Mệnh đề a: Sai"]'
    ) as HTMLButtonElement;
    expect(trueBtnA.getAttribute("aria-checked")).toBe("true");
    expect(falseBtnA.getAttribute("aria-checked")).toBe("false");
    expect(trueBtnA.className).toContain("var(--ok-solid)");
    expect(trueBtnA.className).toContain("var(--ok-fg)");
    expect(trueBtnA.querySelector("svg")).not.toBeNull();
    expect(trueBtnA.closest(".rounded-xl")?.className).toContain("var(--ok-soft)");

    // Statement b selected False -> Rose solid + bad-soft row tint + X svg
    const trueBtnB = container.querySelector(
      'button[aria-label="Mệnh đề b: Đúng"]'
    ) as HTMLButtonElement;
    const falseBtnB = container.querySelector(
      'button[aria-label="Mệnh đề b: Sai"]'
    ) as HTMLButtonElement;
    expect(trueBtnB.getAttribute("aria-checked")).toBe("false");
    expect(falseBtnB.getAttribute("aria-checked")).toBe("true");
    expect(falseBtnB.className).toContain("var(--bad-solid)");
    expect(falseBtnB.className).toContain("var(--bad-fg)");
    expect(falseBtnB.querySelector("svg")).not.toBeNull();
    expect(falseBtnB.closest(".rounded-xl")?.className).toContain("var(--bad-soft)");

    // Statement c unselected -> neutral card
    const trueBtnC = container.querySelector(
      'button[aria-label="Mệnh đề c: Đúng"]'
    ) as HTMLButtonElement;
    expect(trueBtnC.getAttribute("aria-checked")).toBe("false");
    expect(trueBtnC.closest(".rounded-xl")?.className).toContain("var(--card)");

    act(() => {
      trueBtnC.click();
    });
    expect(onSetTrueFalse).toHaveBeenCalledWith("c", true);
  });
});
