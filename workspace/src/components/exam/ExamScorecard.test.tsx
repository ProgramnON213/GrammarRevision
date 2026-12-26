// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TestSettings } from "@/types/test";
import { formatSummaryText, type ExamResult } from "@/utils/examSession";
import ExamScorecard from "./ExamScorecard";

function makeResult(overrides: Partial<ExamResult> = {}): ExamResult {
  return {
    token: "demo-test",
    testTitle: "Đề Ôn Tập Tổng Hợp",
    testSubject: "Tổng hợp",
    studentName: "Nguyễn Minh Anh",
    startedAt: "2026-12-20T09:00:00.000Z",
    submittedAt: "2026-12-20T09:18:42.000Z",
    submitReason: "manual",
    durationSeconds: 1122,
    totalQuestions: 3,
    answeredCount: 3,
    correctCount: 2,
    partialCount: 1,
    earnedPoints: 2.5,
    totalPoints: 3,
    scoreOutOf10: 8.33,
    items: [
      {
        questionId: "q1",
        question: {
          type: "mcq",
          subject: "Tiếng Anh",
          category: "Tenses",
          subcategory: "Past Perfect",
          question: "She _____ before we arrived.",
          options: ["left", "had left"],
          correctAnswer: "had left",
          explanation: "Past Perfect for earlier past action.",
          points: 1,
        },
        answer: { type: "mcq", selected: "had left" },
        status: "correct",
        correct: true,
        earnedPoints: 1,
        maxPoints: 1,
      },
      {
        questionId: "q2",
        question: {
          type: "true_false",
          subject: "Hóa học",
          category: "Ester",
          subcategory: "Phản ứng",
          question: "Xét phản ứng ester hóa:",
          statements: [
            { id: "a", text: "Ý a", correct: true },
            { id: "b", text: "Ý b", correct: false },
            { id: "c", text: "Ý c", correct: true },
            { id: "d", text: "Ý d", correct: false },
          ],
          explanation: "Giải thích chung.",
          points: 1,
        },
        answer: {
          type: "true_false",
          responses: { a: true, b: false, c: true, d: true },
        },
        status: "partial",
        correct: false,
        earnedPoints: 0.5,
        maxPoints: 1,
        statementResults: [
          { id: "a", text: "Ý a", chosen: true, expected: true, correct: true },
          { id: "b", text: "Ý b", chosen: false, expected: false, correct: true },
          { id: "c", text: "Ý c", chosen: true, expected: true, correct: true },
          { id: "d", text: "Ý d", chosen: true, expected: false, correct: false },
        ],
      },
      {
        questionId: "q3",
        question: {
          type: "multi_select",
          subject: "Toán",
          category: "Hàm số",
          subcategory: "Cực trị",
          question: "Chọn đáp án đúng:",
          options: ["A", "B"],
          correctAnswers: ["A", "B"],
          explanation: "A và B đều đúng.",
          points: 1,
        },
        answer: { type: "multi_select", selected: ["A", "B"] },
        status: "correct",
        correct: true,
        earnedPoints: 1,
        maxPoints: 1,
      },
    ],
    ...overrides,
  };
}

const defaultSettings: TestSettings = {
  timeLimitMinutes: 30,
  shuffleQuestions: false,
  shuffleOptions: false,
  showExplanations: true,
  allowRetake: true,
  requireStudentName: true,
};

describe("ExamScorecard", () => {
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

  it("renders ScoreRing, performance badge, raw points, topic breakdown bars, and print-safe classes", async () => {
    const result = makeResult();
    await act(async () => {
      root.render(
        <ExamScorecard result={result} settings={defaultSettings} onRetake={vi.fn()} />
      );
    });

    const ring = container.querySelector('svg[role="img"]');
    expect(ring).not.toBeNull();
    expect(ring?.getAttribute("aria-label")).toBe("Điểm 8.33 trên 10");

    expect(container.textContent).toContain("Xếp loại: Giỏi");
    expect(container.textContent).toContain("2.5 / 3 điểm");
    expect(container.textContent).toContain("Đúng hoàn toàn: 2 / 3 câu");
    expect(container.textContent).toContain("Một phần: 1");
    expect(container.textContent).toContain("Độ chính xác theo chuyên đề");
    expect(container.textContent).toContain("Tiếng Anh · Tenses");
    expect(container.textContent).toContain("100%");
    expect(container.textContent).toContain("Hóa học · Ester");
    expect(container.textContent).toContain("50%");

    const progressBars = container.querySelectorAll('[role="progressbar"]');
    expect(progressBars.length).toBe(3);

    expect(container.innerHTML).toContain("print:bg-white");
    expect(container.innerHTML).toContain("print:text-[#141210]");
    expect(container.innerHTML).toContain("print:border-zinc-300");
    expect(container.innerHTML).not.toContain("bg-black/[0.03]");
  });

  it("renders timeout pill when submitReason is timeout", async () => {
    const result = makeResult({ submitReason: "timeout" });
    await act(async () => {
      root.render(
        <ExamScorecard result={result} settings={defaultSettings} onRetake={vi.fn()} />
      );
    });

    expect(container.textContent).toContain("Tự động nộp khi hết giờ");
  });

  it("handles copy summary, print, retake gating, and review filter tabs", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const onRetake = vi.fn();
    const result = makeResult();

    await act(async () => {
      root.render(
        <ExamScorecard result={result} settings={defaultSettings} onRetake={onRetake} />
      );
    });

    const copyBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Sao chép kết quả")
    );
    await act(async () => {
      copyBtn?.click();
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith(formatSummaryText(result));
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain(
      "Đã sao chép kết quả bài làm vào bộ nhớ tạm."
    );

    const printBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("In / Lưu PDF")
    );
    await act(async () => {
      printBtn?.click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);

    const retakeBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Làm lại bài")
    );
    await act(async () => {
      retakeBtn?.click();
    });
    expect(onRetake).toHaveBeenCalledTimes(1);

    // Filter tabs: "Chưa đạt tối đa (1)" and "Đúng hoàn toàn (2)"
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(3);

    await act(async () => {
      (tabs[1] as HTMLButtonElement).click();
    });
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(container.textContent).toContain("Xét phản ứng ester hóa:");
    expect(container.textContent).not.toContain("She _____ before we arrived.");

    await act(async () => {
      (tabs[2] as HTMLButtonElement).click();
    });
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    expect(container.textContent).toContain("She _____ before we arrived.");
    expect(container.textContent).not.toContain("Xét phản ứng ester hóa:");
  });

  it("hides retake button when allowRetake is false and hides details when showExplanations is false", async () => {
    const result = makeResult();
    await act(async () => {
      root.render(
        <ExamScorecard
          result={result}
          settings={{
            ...defaultSettings,
            allowRetake: false,
            showExplanations: false,
          }}
          onRetake={vi.fn()}
        />
      );
    });

    expect(container.textContent).not.toContain("Làm lại bài");
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(container.textContent).toContain(
      "Đáp án chi tiết và lời giải đã được ẩn cho bài kiểm tra này."
    );
  });

  it("applies dark-on-white print overrides on accent-tier ScoreRing and topic ProgressBar", async () => {
    const result = makeResult({
      scoreOutOf10: 7,
      earnedPoints: 0.7,
      totalPoints: 1,
      items: [
        {
          questionId: "q_accent",
          question: {
            type: "mcq",
            subject: "Toán",
            category: "Hàm số",
            subcategory: "Cực trị",
            question: "Câu hỏi?",
            options: ["A", "B"],
            correctAnswer: "A",
            explanation: "Giải thích.",
            points: 1,
          },
          answer: { type: "mcq", selected: "A" },
          status: "partial",
          correct: false,
          earnedPoints: 0.7,
          maxPoints: 1,
        },
      ],
    });

    await act(async () => {
      root.render(
        <ExamScorecard result={result} settings={defaultSettings} onRetake={vi.fn()} />
      );
    });

    expect(container.textContent).toContain("Xếp loại: Khá");
    const ringCircles = container.querySelectorAll('svg[role="img"] circle');
    const arcCircle = ringCircles[1];
    expect(arcCircle?.getAttribute("class")).toContain("stroke-[color:var(--accent)]");
    expect(arcCircle?.getAttribute("class")).toContain("print:stroke-[#18181b]");

    const topicBar = container.querySelector('[role="progressbar"]');
    expect(topicBar?.className).toContain("[&>div]:print:!bg-[#18181b]");
  });

  it("clamps synthetic out-of-range scoreOutOf10 consistently in ScoreRing and summary card", async () => {
    const highResult = makeResult({ scoreOutOf10: 14 });
    await act(async () => {
      root.render(
        <ExamScorecard result={highResult} settings={defaultSettings} onRetake={vi.fn()} />
      );
    });

    expect(container.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toBe(
      "Điểm 10.0 trên 10"
    );
    expect(container.textContent).toContain("10.0 / 10 điểm");

    const lowResult = makeResult({ scoreOutOf10: -2 });
    await act(async () => {
      root.render(
        <ExamScorecard result={lowResult} settings={defaultSettings} onRetake={vi.fn()} />
      );
    });

    expect(container.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toBe(
      "Điểm 0.0 trên 10"
    );
    expect(container.textContent).toContain("0.0 / 10 điểm");

    const repeatingResult = makeResult({ scoreOutOf10: 8.333333 });
    await act(async () => {
      root.render(
        <ExamScorecard result={repeatingResult} settings={defaultSettings} onRetake={vi.fn()} />
      );
    });

    expect(container.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toBe(
      "Điểm 8.33 trên 10"
    );
    expect(container.textContent).toContain("8.33 / 10 điểm");
  });
});
