// @vitest-environment jsdom
import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Question, QuestionId } from "@/types/grammar";
import type { StudentAnswer } from "@/utils/examSession";
import QuestionPalette from "./QuestionPalette";

const Q1: Question = {
  type: "mcq",
  category: "Đại số",
  subcategory: "Cơ bản",
  question: "Câu 1",
  options: ["A", "B"],
  correctAnswer: "A",
  explanation: "Giải thích 1",
};

const Q2: Question = {
  type: "true_false",
  category: "Hóa học",
  subcategory: "Ester",
  question: "Câu 2",
  statements: [
    { id: "a", text: "a", correct: true },
    { id: "b", text: "b", correct: false },
    { id: "c", text: "c", correct: true },
    { id: "d", text: "d", correct: false },
  ],
  explanation: "Giải thích 2",
};

const Q3: Question = {
  type: "multi_select",
  category: "Toán",
  subcategory: "Hàm số",
  question: "Câu 3",
  options: ["X", "Y"],
  correctAnswers: ["X"],
  explanation: "Giải thích 3",
};

const QUESTION_ORDER: QuestionId[] = ["q_1", "q_2", "q_3"];
const QUESTION_MAP = new Map<QuestionId, Question>([
  ["q_1", Q1],
  ["q_2", Q2],
  ["q_3", Q3],
]);

const ANSWERS: Record<QuestionId, StudentAnswer> = {
  q_1: { type: "mcq", selected: "A" },
  q_2: { type: "true_false", responses: { a: true, b: false } },
};

describe("QuestionPalette", () => {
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

  it("renders null when isOpen is false", () => {
    act(() => {
      root.render(
        <QuestionPalette
          questionOrder={QUESTION_ORDER}
          questionMap={QUESTION_MAP}
          currentIndex={0}
          answers={ANSWERS}
          flaggedIds={[]}
          onSelectQuestion={vi.fn()}
          isOpen={false}
          onClose={vi.fn()}
        />
      );
    });

    expect(container.innerHTML).toBe("");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it("renders accessible modal dialog, aria-current='step', >=40x40 tiles, and partial/flagged labels", () => {
    act(() => {
      root.render(
        <QuestionPalette
          questionOrder={QUESTION_ORDER}
          questionMap={QUESTION_MAP}
          currentIndex={1}
          answers={ANSWERS}
          flaggedIds={["q_2"]}
          onSelectQuestion={vi.fn()}
          isOpen={true}
          onClose={vi.fn()}
        />
      );
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(dialog?.getAttribute("aria-labelledby")).toBe("question-palette-title");
    expect(container.querySelector("#question-palette-title")?.textContent).toContain(
      "Danh sách câu hỏi"
    );
    expect(container.textContent).toContain("1 / 3 hoàn thành");

    const tile1 = container.querySelector('button[aria-label*="Câu 1"]') as HTMLButtonElement;
    const tile2 = container.querySelector('button[aria-label*="Câu 2"]') as HTMLButtonElement;
    const tile3 = container.querySelector('button[aria-label*="Câu 3"]') as HTMLButtonElement;

    expect(tile1.getAttribute("aria-label")).toBe("Câu 1, đã làm");
    expect(tile1.getAttribute("aria-current")).toBeNull();
    expect(tile1.className).toContain("min-h-[40px]");
    expect(tile1.className).toContain("min-w-[40px]");
    expect(tile1.className).toContain("var(--accent)");

    expect(tile2.getAttribute("aria-label")).toBe(
      "Câu 2, làm dở (2/4 ý), đã đánh dấu, đang xem"
    );
    expect(tile2.getAttribute("aria-current")).toBe("step");
    expect(tile2.className).toContain("var(--warn-soft)");
    expect(tile2.className).toContain("var(--focus-ring)");

    expect(tile3.getAttribute("aria-label")).toBe("Câu 3, chưa làm");
  });

  it("calls onSelectQuestion and onClose on tile click, closes on Escape/backdrop, traps Tab, and restores focus safely", () => {
    const triggerBtn = document.createElement("button");
    triggerBtn.textContent = "Mở danh sách";
    document.body.appendChild(triggerBtn);
    triggerBtn.focus();

    const triggerRef = createRef<HTMLButtonElement>();
    (triggerRef as { current: HTMLButtonElement | null }).current = triggerBtn;

    const onSelectQuestion = vi.fn();
    const onClose = vi.fn();

    act(() => {
      root.render(
        <QuestionPalette
          questionOrder={QUESTION_ORDER}
          questionMap={QUESTION_MAP}
          currentIndex={0}
          answers={ANSWERS}
          flaggedIds={[]}
          onSelectQuestion={onSelectQuestion}
          isOpen={true}
          onClose={onClose}
          returnFocusRef={triggerRef}
        />
      );
    });

    const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Tab trap inside dialog (must work in jsdom where offsetParent === null)
    const focusables = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button"));
    expect(focusables.length).toBeGreaterThan(1);
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    act(() => {
      last.focus();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    });
    expect(document.activeElement).toBe(first);

    act(() => {
      first.focus();
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true })
      );
    });
    expect(document.activeElement).toBe(last);

    // Tile click selects and closes
    const tile3 = container.querySelector('button[aria-label*="Câu 3"]') as HTMLButtonElement;
    act(() => {
      tile3.click();
    });
    expect(onSelectQuestion).toHaveBeenCalledWith(2);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Escape calls onClose
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(2);

    // Closing restores focus to returnFocusRef when still in DOM
    act(() => {
      root.render(
        <QuestionPalette
          questionOrder={QUESTION_ORDER}
          questionMap={QUESTION_MAP}
          currentIndex={0}
          answers={ANSWERS}
          flaggedIds={[]}
          onSelectQuestion={onSelectQuestion}
          isOpen={false}
          onClose={onClose}
          returnFocusRef={triggerRef}
        />
      );
    });
    expect(document.activeElement).toBe(triggerBtn);

    // Detached returnFocusRef (e.g. timer expiry unmount) must NOT steal focus
    const otherEl = document.createElement("button");
    document.body.appendChild(otherEl);
    act(() => {
      root.render(
        <QuestionPalette
          questionOrder={QUESTION_ORDER}
          questionMap={QUESTION_MAP}
          currentIndex={0}
          answers={ANSWERS}
          flaggedIds={[]}
          onSelectQuestion={onSelectQuestion}
          isOpen={true}
          onClose={onClose}
          returnFocusRef={triggerRef}
        />
      );
    });
    triggerBtn.remove();
    otherEl.focus();
    act(() => {
      root.unmount();
    });
    expect(document.activeElement).toBe(otherEl);
    otherEl.remove();
  });
});
