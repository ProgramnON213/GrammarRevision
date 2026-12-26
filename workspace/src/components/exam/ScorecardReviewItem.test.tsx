// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GradedQuestion } from "@/utils/examSession";
import ScorecardReviewItem from "./ScorecardReviewItem";

describe("ScorecardReviewItem", () => {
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

  it("renders mcq correct, incorrect, and unanswered items using Zen semantic tokens and print classes", async () => {
    const correctMcq: GradedQuestion = {
      questionId: "q_mcq_1",
      question: {
        type: "mcq",
        subject: "Tiếng Anh",
        category: "Tenses",
        subcategory: "Past Simple",
        question: "We _____ soccer yesterday.",
        options: ["play", "played"],
        correctAnswer: "played",
        explanation: "Use **Past Simple** for completed actions.",
        points: 1,
      },
      answer: { type: "mcq", selected: "played" },
      status: "correct",
      correct: true,
      earnedPoints: 1,
      maxPoints: 1,
    };

    await act(async () => {
      root.render(<ScorecardReviewItem item={correctMcq} number={1} />);
    });

    const card = container.firstElementChild as HTMLElement;
    expect(card.className).toContain("border-l-4");
    expect(card.className).toContain("border-l-[color:var(--ok-solid)]");
    expect(card.className).toContain("print:bg-white");
    expect(card.className).toContain("print:text-[#141210]");
    expect(card.className).toContain("print:border-zinc-300");
    expect(card.innerHTML).not.toContain("emerald-700");
    expect(card.innerHTML).not.toContain("bg-black/[0.03]");
    expect(card.textContent).toContain("Câu 1");
    expect(card.textContent).toContain("Đúng");
    expect(card.textContent).toContain("1 / 1 điểm");
    expect(card.textContent).toContain("played");
    expect(card.querySelector("strong")?.textContent).toBe("Past Simple");

    const unansweredMcq: GradedQuestion = {
      ...correctMcq,
      questionId: "q_mcq_2",
      answer: null,
      status: "unanswered",
      correct: false,
      earnedPoints: 0,
    };

    await act(async () => {
      root.render(<ScorecardReviewItem item={unansweredMcq} number={2} />);
    });

    const unansweredCard = container.firstElementChild as HTMLElement;
    expect(unansweredCard.className).toContain("border-l-[color:var(--bad-solid)]");
    expect(unansweredCard.textContent).toContain("Bỏ trống");
    expect(unansweredCard.textContent).toContain("Chưa chọn");
    expect(unansweredCard.textContent).toContain("0 / 1 điểm");
  });

  it("renders multi_select chosen badges with semantic ok/bad tokens and unanswered fallback", async () => {
    const multiWrong: GradedQuestion = {
      questionId: "q_ms_1",
      question: {
        type: "multi_select",
        subject: "Toán",
        category: "Hàm số",
        subcategory: "Cực trị",
        question: "Chọn các khẳng định đúng:",
        options: ["A", "B", "C"],
        correctAnswers: ["A", "B"],
        explanation: "A và B đều đúng.",
        points: 1,
      },
      answer: { type: "multi_select", selected: ["A", "C"] },
      status: "incorrect",
      correct: false,
      earnedPoints: 0,
      maxPoints: 1,
    };

    await act(async () => {
      root.render(<ScorecardReviewItem item={multiWrong} number={3} />);
    });

    const card = container.firstElementChild as HTMLElement;
    expect(card.className).toContain("border-l-[color:var(--bad-solid)]");
    expect(card.textContent).toContain("Sai");
    expect(card.innerHTML).toContain("var(--ok-soft)");
    expect(card.innerHTML).toContain("var(--bad-soft)");
    expect(card.innerHTML).not.toContain("emerald-700");

    const multiEmpty: GradedQuestion = {
      ...multiWrong,
      answer: null,
      status: "unanswered",
    };

    await act(async () => {
      root.render(<ScorecardReviewItem item={multiEmpty} number={4} />);
    });

    expect(container.textContent).toContain("Bỏ trống");
    expect(container.textContent).toContain("Chưa chọn");
  });

  it("renders true_false partial MOET state with warn border, per-statement feedback, and statement notes", async () => {
    const partialTf: GradedQuestion = {
      questionId: "q_tf_1",
      question: {
        type: "true_false",
        subject: "Hóa học",
        category: "Ester",
        subcategory: "Phản ứng",
        question: "Xét các nhận định sau:",
        statements: [
          { id: "a", text: "Ý a", correct: true, explanation: "Giải thích ý a." },
          { id: "b", text: "Ý b", correct: false },
          { id: "c", text: "Ý c", correct: true },
          { id: "d", text: "Ý d", correct: false },
        ],
        explanation: "Giải thích chung.",
        points: 1,
      },
      answer: {
        type: "true_false",
        responses: { a: true, b: true, c: true },
      },
      status: "partial",
      correct: false,
      earnedPoints: 0.25,
      maxPoints: 1,
      statementResults: [
        {
          id: "a",
          text: "Ý a",
          chosen: true,
          expected: true,
          correct: true,
          explanation: "Giải thích ý a.",
        },
        {
          id: "b",
          text: "Ý b",
          chosen: true,
          expected: false,
          correct: false,
        },
        {
          id: "c",
          text: "Ý c",
          chosen: true,
          expected: true,
          correct: true,
        },
        {
          id: "d",
          text: "Ý d",
          chosen: null,
          expected: false,
          correct: false,
        },
      ],
    };

    await act(async () => {
      root.render(<ScorecardReviewItem item={partialTf} number={5} />);
    });

    const card = container.firstElementChild as HTMLElement;
    expect(card.className).toContain("border-l-[color:var(--warn-solid)]");
    expect(card.innerHTML).not.toContain("amber-700");
    expect(card.textContent).toContain("Đúng một phần");
    expect(card.textContent).toContain("0.25 / 1 điểm");
    expect(card.textContent).toContain("a)");
    expect(card.textContent).toContain("d)");
    expect(card.textContent).toContain("Bỏ trống");
    expect(card.textContent).toContain("Ghi chú ý a):");
    expect(card.textContent).toContain("Giải thích ý a.");
    expect(card.querySelectorAll('[aria-label="Ý đúng"]')).toHaveLength(2);
    expect(card.querySelectorAll('[aria-label="Ý sai"]')).toHaveLength(2);
  });
});
