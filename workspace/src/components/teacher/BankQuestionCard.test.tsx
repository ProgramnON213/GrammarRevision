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
import BankQuestionCard from "./BankQuestionCard";

function makeMcq(): ParsedQuestion {
  const question: McqQuestion = {
    type: "mcq",
    subject: "Tiếng Anh",
    category: "Tenses",
    subcategory: "Past Simple",
    points: 0.5,
    question: "She _____ to school yesterday.",
    options: ["go", "went", "gone", "going"],
    correctAnswer: "went",
    explanation: "Dùng thì quá khứ đơn với yesterday.",
  };
  return { id: buildQuestionId(question), question };
}

function makeMultiSelect(): ParsedQuestion {
  const question: MultiSelectQuestion = {
    type: "multi_select",
    subject: "Toán học",
    category: "Số học",
    subcategory: "Số nguyên tố",
    points: 1,
    question: "Chọn các số nguyên tố:",
    options: ["2", "4", "7", "9"],
    correctAnswers: ["2", "7"],
    explanation: "Chỉ 2 và 7 chia hết cho 1 và chính nó.",
  };
  return { id: buildQuestionId(question), question };
}

function makeTrueFalse(): ParsedQuestion {
  const question: TrueFalseQuestion = {
    type: "true_false",
    subject: "Hóa học",
    category: "Vô cơ",
    subcategory: "Axit - Bazơ",
    points: 1,
    question: "Xét các mệnh đề sau:",
    statements: [
      { id: "a", text: "HCl là axit mạnh.", correct: true, explanation: "Phân li hoàn toàn." },
      { id: "b", text: "NaCl là bazơ.", correct: false },
    ],
    explanation: "Kiến thức cơ bản về chất điện li.",
  };
  return { id: buildQuestionId(question), question };
}

describe("BankQuestionCard", () => {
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

  it("renders solid --card unselected and --accent-soft selected surfaces with tabular-nums points and --ok answer preview", () => {
    const mcq = makeMcq();
    const onToggle = vi.fn();

    act(() => {
      root.render(<BankQuestionCard item={mcq} isSelected={false} onToggle={onToggle} />);
    });

    const articleUnselected = container.querySelector("article") as HTMLElement;
    expect(articleUnselected.className).toContain("bg-[color:var(--card)]");
    expect(articleUnselected.className).toContain("border-[color:var(--border)]");
    expect(articleUnselected.innerHTML).not.toContain("bg-white/60");
    expect(articleUnselected.innerHTML).not.toContain("bg-emerald-");
    expect(articleUnselected.textContent).toContain("Tiếng Anh");
    expect(articleUnselected.textContent).toContain("0.5 điểm");
    expect(articleUnselected.innerHTML).toContain("tabular-nums");
    expect(articleUnselected.innerHTML).toContain("text-[color:var(--ok)]");

    const toggleBtn = container.querySelector("button[aria-pressed]") as HTMLButtonElement;
    expect(toggleBtn.getAttribute("aria-pressed")).toBe("false");
    expect(toggleBtn.textContent).toContain("Thêm");

    act(() => {
      toggleBtn.click();
    });
    expect(onToggle).toHaveBeenCalledWith(mcq);

    act(() => {
      root.render(<BankQuestionCard item={mcq} isSelected={true} onToggle={onToggle} />);
    });

    const articleSelected = container.querySelector("article") as HTMLElement;
    expect(articleSelected.className).toContain("bg-[color:var(--accent-soft)]");
    expect(articleSelected.className).toContain("border-[color:var(--accent)]");
    const selectedBtn = container.querySelector("button[aria-pressed]") as HTMLButtonElement;
    expect(selectedBtn.getAttribute("aria-pressed")).toBe("true");
    expect(selectedBtn.textContent).toContain("Đã thêm");
    expect(selectedBtn.className).toContain("bg-[color:var(--accent)]");
    expect(selectedBtn.className).toContain("text-[color:var(--accent-fg)]");
  });

  it("expands and collapses mcq options with semantic --ok* highlight and explanation", () => {
    const mcq = makeMcq();
    act(() => {
      root.render(<BankQuestionCard item={mcq} isSelected={false} onToggle={vi.fn()} />);
    });

    const expandBtn = container.querySelector("button[aria-expanded]") as HTMLButtonElement;
    expect(expandBtn.getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("Giải thích:");

    act(() => {
      expandBtn.click();
    });

    expect(expandBtn.getAttribute("aria-expanded")).toBe("true");
    expect(expandBtn.textContent).toContain("Thu gọn");
    expect(container.textContent).toContain("Giải thích:");
    expect(container.textContent).toContain("Dùng thì quá khứ đơn với yesterday.");

    const optionItems = Array.from(container.querySelectorAll("ul li"));
    expect(optionItems).toHaveLength(4);
    expect(optionItems[1].className).toContain("bg-[color:var(--ok-soft)]");
    expect(optionItems[1].className).toContain("border-[color:var(--ok-border)]");
    expect(optionItems[0].className).toContain("bg-[color:var(--subtle)]");
  });

  it("renders multi_select answer chips and expanded correct options cleanly", () => {
    const ms = makeMultiSelect();
    act(() => {
      root.render(<BankQuestionCard item={ms} isSelected={false} onToggle={vi.fn()} />);
    });

    expect(container.textContent).toContain("2");
    expect(container.textContent).toContain("7");

    const expandBtn = container.querySelector("button[aria-expanded]") as HTMLButtonElement;
    act(() => {
      expandBtn.click();
    });

    const optionItems = Array.from(container.querySelectorAll("ul li"));
    expect(optionItems[0].className).toContain("bg-[color:var(--ok-soft)]");
    expect(optionItems[2].className).toContain("bg-[color:var(--ok-soft)]");
    expect(optionItems[1].className).toContain("bg-[color:var(--subtle)]");
  });

  it("renders true_false preview and semantic --ok* / --bad* statement badges when expanded", () => {
    const tf = makeTrueFalse();
    act(() => {
      root.render(<BankQuestionCard item={tf} isSelected={false} onToggle={vi.fn()} />);
    });

    expect(container.textContent).toContain("a) Đúng · b) Sai");

    const expandBtn = container.querySelector("button[aria-expanded]") as HTMLButtonElement;
    act(() => {
      expandBtn.click();
    });

    const statements = Array.from(container.querySelectorAll("ul li"));
    expect(statements).toHaveLength(2);
    expect(statements[0].innerHTML).toContain("bg-[color:var(--ok-soft)]");
    expect(statements[0].innerHTML).toContain("text-[color:var(--ok)]");
    expect(statements[0].textContent).toContain("Phân li hoàn toàn.");
    expect(statements[1].innerHTML).toContain("bg-[color:var(--bad-soft)]");
    expect(statements[1].innerHTML).toContain("text-[color:var(--bad)]");
  });
});
