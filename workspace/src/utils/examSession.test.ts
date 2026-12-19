import { afterEach, describe, expect, it, vi } from "vitest";
import type { LoadedTest } from "@/types/test";
import {
  formatDuration,
  formatRemainingTime,
  formatScoreOutOf10,
  formatSummaryText,
  gradeExam,
  prepareExamOrder,
  startCountdown,
} from "@/utils/examSession";

const sampleTest: LoadedTest = {
  version: 1,
  token: "sample-past-simple",
  title: "Past Simple — Quick Check",
  subject: "",
  description: "Sample test",
  createdAt: "2026-12-18T11:30:00.000Z",
  settings: {
    timeLimitMinutes: 10,
    shuffleQuestions: false,
    shuffleOptions: false,
    showExplanations: true,
    allowRetake: true,
    requireStudentName: true,
  },
  questions: [
    {
      id: "q_1",
      question: {
        type: "mcq",
        category: "Tenses",
        subcategory: "Past Simple",
        question: "We _____ (play) soccer yesterday.",
        options: ["play", "played", "playing", "plays"],
        correctAnswer: "played",
        explanation: "Regular verb + -ed.",
      },
    },
    {
      id: "q_2",
      question: {
        type: "mcq",
        category: "Tenses",
        subcategory: "Past Simple",
        question: "She _____ (go) home.",
        options: ["goes", "went", "gone", "goed"],
        correctAnswer: "went",
        explanation: "Irregular verb.",
      },
    },
    {
      id: "q_3",
      question: {
        type: "mcq",
        category: "Tenses",
        subcategory: "Past Simple",
        question: "They _____ (be) happy.",
        options: ["was", "were", "is", "are"],
        correctAnswer: "were",
        explanation: "Plural subject takes 'were'.",
      },
    },
  ],
};

describe("prepareExamOrder", () => {
  it("preserves question and option order when shuffle settings are false", () => {
    const order = prepareExamOrder(sampleTest);
    expect(order.questionOrder).toEqual(["q_1", "q_2", "q_3"]);
    expect(order.optionOrders["q_1"]).toEqual(["play", "played", "playing", "plays"]);
    expect(order.optionOrders["q_2"]).toEqual(["goes", "went", "gone", "goed"]);
  });

  it("shuffles questions and options deterministically when enabled without losing items", () => {
    const shuffledTest: LoadedTest = {
      ...sampleTest,
      settings: {
        ...sampleTest.settings,
        shuffleQuestions: true,
        shuffleOptions: true,
      },
    };
    const zeroRng = () => 0;
    const order = prepareExamOrder(shuffledTest, zeroRng);

    expect(order.questionOrder).toHaveLength(3);
    expect(new Set(order.questionOrder)).toEqual(new Set(["q_1", "q_2", "q_3"]));
    expect(order.questionOrder).not.toEqual(["q_1", "q_2", "q_3"]);

    expect(order.optionOrders["q_1"]).toHaveLength(4);
    expect(new Set(order.optionOrders["q_1"])).toEqual(
      new Set(["play", "played", "playing", "plays"])
    );
    expect(order.optionOrders["q_1"]).not.toEqual(["play", "played", "playing", "plays"]);
  });
});

describe("gradeExam", () => {
  it("computes 10-point score, raw count, duration, and marks unanswered items as incorrect", () => {
    const result = gradeExam({
      test: sampleTest,
      questionOrder: ["q_1", "q_2", "q_3"],
      answers: {
        q_1: "played",
        q_2: "goes",
      },
      studentName: "Nguyen Van A",
      startedAt: "2026-12-18T10:00:00.000Z",
      submittedAt: "2026-12-18T10:02:15.000Z",
      submitReason: "manual",
    });

    expect(result.token).toBe("sample-past-simple");
    expect(result.studentName).toBe("Nguyen Van A");
    expect(result.totalQuestions).toBe(3);
    expect(result.answeredCount).toBe(2);
    expect(result.correctCount).toBe(1);
    expect(result.scoreOutOf10).toBe(3.33);
    expect(result.durationSeconds).toBe(135);
    expect(result.items[0]).toMatchObject({ questionId: "q_1", chosen: "played", correct: true });
    expect(result.items[1]).toMatchObject({ questionId: "q_2", chosen: "goes", correct: false });
    expect(result.items[2]).toMatchObject({ questionId: "q_3", chosen: null, correct: false });
  });

  it("awards 10 out of 10 when every answer is correct", () => {
    const result = gradeExam({
      test: sampleTest,
      questionOrder: ["q_1", "q_2", "q_3"],
      answers: { q_1: "played", q_2: "went", q_3: "were" },
      studentName: "",
      startedAt: "2026-12-18T10:00:00.000Z",
      submittedAt: "2026-12-18T10:00:45.000Z",
      submitReason: "timeout",
    });

    expect(result.correctCount).toBe(3);
    expect(result.scoreOutOf10).toBe(10);
    expect(result.submitReason).toBe("timeout");
  });
});

describe("formatting helpers", () => {
  it("formats 10-point scores cleanly", () => {
    expect(formatScoreOutOf10(10)).toBe("10.0");
    expect(formatScoreOutOf10(8)).toBe("8.0");
    expect(formatScoreOutOf10(7.5)).toBe("7.5");
    expect(formatScoreOutOf10(6.67)).toBe("6.67");
    expect(formatScoreOutOf10(0)).toBe("0.0");
  });

  it("formats remaining countdown time as MM:SS or HH:MM:SS", () => {
    expect(formatRemainingTime(0)).toBe("00:00");
    expect(formatRemainingTime(-5000)).toBe("00:00");
    expect(formatRemainingTime(500)).toBe("00:01");
    expect(formatRemainingTime(585_000)).toBe("09:45");
    expect(formatRemainingTime(3_900_000)).toBe("01:05:00");
  });

  it("formats elapsed durations clearly", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(42)).toBe("42s");
    expect(formatDuration(120)).toBe("2m");
    expect(formatDuration(135)).toBe("2m 15s");
    expect(formatDuration(3665)).toBe("1h 1m 5s");
  });

  it("formats a plain-text summary with 10-point score and raw count", () => {
    const result = gradeExam({
      test: sampleTest,
      questionOrder: ["q_1", "q_2", "q_3"],
      answers: { q_1: "played", q_2: "went", q_3: "was" },
      studentName: "Tran Thi B",
      startedAt: "2026-12-18T10:00:00.000Z",
      submittedAt: "2026-12-18T10:03:05.000Z",
      submitReason: "manual",
    });

    const summary = formatSummaryText(result);
    expect(summary).toContain("Past Simple — Quick Check");
    expect(summary).toContain("Tran Thi B");
    expect(summary).toContain("6.67 / 10");
    expect(summary).toContain("2 / 3");
    expect(summary).toContain("3m 5s");
    expect(summary).not.toContain("%");
  });
});

describe("startCountdown", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("emits only on whole-second changes and invokes onExpire exactly once at 0", () => {
    vi.useFakeTimers();
    let nowMs = 10_000;
    const endMs = 12_000;
    const ticks: number[] = [];
    const onExpire = vi.fn();

    const stop = startCountdown(endMs, (sec) => ticks.push(sec), onExpire, () => nowMs);
    expect(ticks).toEqual([2]);
    expect(onExpire).not.toHaveBeenCalled();

    // Advance 500ms: still 2 seconds remaining (Math.ceil(1.5) === 2) -> no redundant emit
    nowMs = 10_500;
    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([2]);

    // Cross into 1 second remaining
    nowMs = 11_200;
    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([2, 1]);

    // Expire and keep ticking -> onExpire fires once
    nowMs = 12_100;
    vi.advanceTimersByTime(1000);
    expect(ticks).toEqual([2, 1, 0]);
    expect(onExpire).toHaveBeenCalledTimes(1);

    stop();
  });
});
