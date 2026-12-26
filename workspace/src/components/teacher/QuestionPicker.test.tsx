// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  McqQuestion,
  MultiSelectQuestion,
  ParsedQuestion,
  TrueFalseQuestion,
} from "@/types/grammar";
import { buildQuestionId } from "@/utils/questionValidation";
import QuestionPicker from "./QuestionPicker";

function makeBank(): ParsedQuestion[] {
  const q1: McqQuestion = {
    type: "mcq",
    subject: "Tiếng Anh",
    category: "Tenses",
    subcategory: "Past Simple",
    points: 0.5,
    question: "We _____ soccer yesterday.",
    options: ["play", "played", "playing", "plays"],
    correctAnswer: "played",
    explanation: "Past Simple.",
  };
  const q2: MultiSelectQuestion = {
    type: "multi_select",
    subject: "Toán học",
    category: "Số học",
    subcategory: "Số nguyên tố",
    points: 1,
    question: "Chọn các số nguyên tố:",
    options: ["2", "4", "7"],
    correctAnswers: ["2", "7"],
    explanation: "2 và 7 là số nguyên tố.",
  };
  const q3: TrueFalseQuestion = {
    type: "true_false",
    subject: "Hóa học",
    category: "Vô cơ",
    subcategory: "Axit",
    points: 1,
    question: "Xét các nhận định về HCl:",
    statements: [
      { id: "a", text: "HCl là axit mạnh.", correct: true },
      { id: "b", text: "HCl làm xanh quỳ tím.", correct: false },
    ],
    explanation: "Axit làm đỏ quỳ tím.",
  };
  const q4: McqQuestion = {
    type: "mcq",
    category: "General",
    subcategory: "Misc",
    points: 0.25,
    question: "Câu chưa phân môn về đại số.",
    options: ["A", "B", "C"],
    correctAnswer: "A",
    explanation: "Giải thích chung.",
  };
  return [q1, q2, q3, q4].map((question) => ({
    id: buildQuestionId(question),
    question,
  }));
}

function setControlValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  descriptor?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("QuestionPicker", () => {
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

  it("uses solid Zen --card selects/search, --subtle bulk bar, and --focus-ring classes", () => {
    const bank = makeBank();
    act(() => {
      root.render(
        <QuestionPicker
          bankQuestions={bank}
          selectedQuestions={[bank[0]]}
          onToggleQuestion={vi.fn()}
          onAddQuestions={vi.fn()}
          onRemoveQuestion={vi.fn()}
          onMoveQuestion={vi.fn()}
          onClearSelected={vi.fn()}
        />
      );
    });

    const subjectSelect = container.querySelector("#teacher-filter-subject") as HTMLSelectElement;
    const searchInput = container.querySelector("#teacher-filter-search") as HTMLInputElement;

    expect(subjectSelect.className).toContain("bg-[color:var(--card)]");
    expect(subjectSelect.className).toContain("--focus-ring");
    expect(subjectSelect.className).not.toContain("dark:bg-[#191816]");
    expect(subjectSelect.className).not.toContain("bg-white/80");

    expect(searchInput.className).toContain("bg-[color:var(--card)]");
    expect(searchInput.className).toContain("--focus-ring");
    expect(container.innerHTML).not.toContain("bg-white/60");
    expect(container.innerHTML).not.toContain("bg-black/[0.03]");
  });

  it("cascades subject -> category -> subcategory filters, filters by type/search, and supports unassigned subject", () => {
    const bank = makeBank();
    act(() => {
      root.render(
        <QuestionPicker
          bankQuestions={bank}
          selectedQuestions={[]}
          onToggleQuestion={vi.fn()}
          onAddQuestions={vi.fn()}
          onRemoveQuestion={vi.fn()}
          onMoveQuestion={vi.fn()}
          onClearSelected={vi.fn()}
        />
      );
    });

    const subjectSelect = container.querySelector("#teacher-filter-subject") as HTMLSelectElement;
    const categorySelect = container.querySelector("#teacher-filter-category") as HTMLSelectElement;
    const subcategorySelect = container.querySelector(
      "#teacher-filter-subcategory"
    ) as HTMLSelectElement;
    const typeSelect = container.querySelector("#teacher-filter-type") as HTMLSelectElement;
    const searchInput = container.querySelector("#teacher-filter-search") as HTMLInputElement;

    expect(container.textContent).toContain("Câu hỏi phù hợp: 4");

    // Filter by subject -> updates categories & resets category/subcategory
    act(() => {
      setControlValue(subjectSelect, "Toán học");
    });
    expect(container.textContent).toContain("Câu hỏi phù hợp: 1");
    expect(Array.from(categorySelect.options).map((o) => o.value)).toEqual(["ALL", "Số học"]);

    // Filter unassigned subject
    act(() => {
      setControlValue(subjectSelect, "__UNASSIGNED__");
    });
    expect(container.textContent).toContain("Câu hỏi phù hợp: 1");
    expect(container.textContent).toContain("Câu chưa phân môn");

    // Reset subject and filter by type & search
    act(() => {
      setControlValue(subjectSelect, "ALL");
      setControlValue(typeSelect, "true_false");
    });
    expect(container.textContent).toContain("Câu hỏi phù hợp: 1");
    expect(container.textContent).toContain("Xét các nhận định về HCl:");

    act(() => {
      setControlValue(typeSelect, "ALL");
      setControlValue(categorySelect, "Tenses");
    });
    expect(Array.from(subcategorySelect.options).map((o) => o.value)).toEqual([
      "ALL",
      "Past Simple",
    ]);

    act(() => {
      setControlValue(categorySelect, "ALL");
      setControlValue(searchInput, "soccer");
    });
    expect(container.textContent).toContain("Câu hỏi phù hợp: 1");
    expect(container.textContent).toContain("We _____ soccer yesterday.");
  });

  it("supports bulk random add, add all filtered, and clear selected", () => {
    const bank = makeBank();
    const onAddQuestions = vi.fn();
    const onClearSelected = vi.fn();

    act(() => {
      root.render(
        <QuestionPicker
          bankQuestions={bank}
          selectedQuestions={[bank[0]]}
          onToggleQuestion={vi.fn()}
          onAddQuestions={onAddQuestions}
          onRemoveQuestion={vi.fn()}
          onMoveQuestion={vi.fn()}
          onClearSelected={onClearSelected}
        />
      );
    });

    const randomInput = container.querySelector("#teacher-random-count") as HTMLInputElement;
    act(() => {
      setControlValue(randomInput, "2");
    });

    const addRandomBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Thêm ngẫu nhiên")
    ) as HTMLButtonElement;
    act(() => {
      addRandomBtn.click();
    });
    expect(onAddQuestions).toHaveBeenCalledTimes(1);
    expect(onAddQuestions.mock.calls[0][0]).toHaveLength(2);
    expect(onAddQuestions.mock.calls[0][0].every((q: ParsedQuestion) => q.id !== bank[0].id)).toBe(
      true
    );

    const addAllBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Thêm tất cả đang lọc (3)")
    ) as HTMLButtonElement;
    act(() => {
      addAllBtn.click();
    });
    expect(onAddQuestions).toHaveBeenCalledTimes(2);
    expect(onAddQuestions.mock.calls[1][0]).toHaveLength(3);

    const clearBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Xóa toàn bộ đã chọn")
    ) as HTMLButtonElement;
    act(() => {
      clearBtn.click();
    });
    expect(onClearSelected).toHaveBeenCalledTimes(1);
  });

  it("renders accessible reorder/remove buttons (min 28x28) in ordered list and triggers callbacks", () => {
    const bank = makeBank();
    const onMoveQuestion = vi.fn();
    const onRemoveQuestion = vi.fn();

    act(() => {
      root.render(
        <QuestionPicker
          bankQuestions={bank}
          selectedQuestions={[bank[0], bank[1]]}
          onToggleQuestion={vi.fn()}
          onAddQuestions={vi.fn()}
          onRemoveQuestion={onRemoveQuestion}
          onMoveQuestion={onMoveQuestion}
          onClearSelected={vi.fn()}
        />
      );
    });

    expect(container.textContent).toContain("2 câu đã chọn");
    expect(container.textContent).toContain("Tổng 1.5 điểm");

    const moveUpFirst = container.querySelector(
      'button[aria-label="Đưa câu 1 lên"]'
    ) as HTMLButtonElement;
    const moveDownFirst = container.querySelector(
      'button[aria-label="Đưa câu 1 xuống"]'
    ) as HTMLButtonElement;
    const removeSecond = container.querySelector(
      'button[aria-label="Xóa câu 2"]'
    ) as HTMLButtonElement;

    expect(moveUpFirst.disabled).toBe(true);
    expect(moveDownFirst.className).toContain("min-h-[28px]");
    expect(moveDownFirst.className).toContain("min-w-[28px]");
    expect(removeSecond.className).toContain("min-h-[28px]");
    expect(removeSecond.className).toContain("min-w-[28px]");

    act(() => {
      moveDownFirst.click();
      removeSecond.click();
    });

    expect(onMoveQuestion).toHaveBeenCalledWith(0, 1);
    expect(onRemoveQuestion).toHaveBeenCalledWith(bank[1].id);
  });
});
