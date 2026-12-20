import { afterEach, describe, expect, it, vi } from "vitest";
import type { LoadedTest } from "@/types/test";
import {
  formatDuration,
  formatPoints,
  formatRemainingTime,
  formatScoreOutOf10,
  formatSummaryText,
  getAnswerProgressStatus,
  gradeExam,
  gradeQuestion,
  prepareExamOrder,
  startCountdown,
  type StudentAnswer,
} from "@/utils/examSession";

const sampleV1Test: LoadedTest = {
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

const sampleMixedV2Test: LoadedTest = {
  version: 2,
  token: "sample-multi-subject",
  title: "Đề mẫu tổng hợp — Toán & Hóa học",
  subject: "Tổng hợp",
  description: "Đề kiểm tra đa môn",
  createdAt: "2026-12-19T01:30:00.000Z",
  settings: {
    timeLimitMinutes: 15,
    shuffleQuestions: false,
    shuffleOptions: false,
    showExplanations: true,
    allowRetake: true,
    requireStudentName: true,
  },
  questions: [
    {
      id: "q_mcq",
      question: {
        type: "mcq",
        subject: "Toán",
        category: "Hàm số",
        subcategory: "Cực trị",
        points: 0.25,
        question: "Giá trị cực đại bằng bao nhiêu?",
        options: ["$-1$", "$0$", "$1$", "$4$"],
        correctAnswer: "$4$",
        explanation: "Cực đại bằng 4.",
      },
    },
    {
      id: "q_ms",
      question: {
        type: "multi_select",
        subject: "Toán",
        category: "Số học",
        subcategory: "Số nguyên tố",
        points: 0.5,
        question: "Chọn tất cả số nguyên tố:",
        options: ["$2$", "$9$", "$13$", "$21$", "$29$"],
        correctAnswers: ["$2$", "$13$", "$29$"],
        explanation: "2, 13, 29 là số nguyên tố.",
      },
    },
    {
      id: "q_tf4",
      question: {
        type: "true_false",
        subject: "Toán",
        category: "Hàm số",
        subcategory: "Hàm bậc hai",
        points: 1,
        question: "Xét $f(x) = x^2 - 4x + 3$:",
        statements: [
          { id: "a", text: "Đạo hàm là $2x - 4$.", correct: true, explanation: "Đúng." },
          { id: "b", text: "Đồng biến trên $(-\\infty; 2)$.", correct: false, explanation: "Sai." },
          { id: "c", text: "GTNN bằng $-1$.", correct: true },
          { id: "d", text: "Nghiệm là $-1, -3$.", correct: false },
        ],
        explanation: "Parabol có đỉnh I(2; -1).",
      },
    },
    {
      id: "q_tf3",
      question: {
        type: "true_false",
        subject: "Hóa học",
        category: "Hóa vô cơ",
        subcategory: "pH",
        points: 1.5,
        question: "Xét dung dịch axit/bazơ:",
        statements: [
          { id: "a", text: "HCl làm quỳ tím hóa đỏ.", correct: true },
          { id: "b", text: "NaCl trung tính.", correct: true },
          { id: "c", text: "NaOH có pH < 7.", correct: false },
        ],
        explanation: "Tính chất cơ bản.",
      },
    },
  ],
};

describe("prepareExamOrder", () => {
  it("preserves question and option order when shuffle settings are false", () => {
    const order = prepareExamOrder(sampleV1Test);
    expect(order.questionOrder).toEqual(["q_1", "q_2", "q_3"]);
    expect(order.optionOrders["q_1"]).toEqual(["play", "played", "playing", "plays"]);
    expect(order.optionOrders["q_2"]).toEqual(["goes", "went", "gone", "goed"]);
  });

  it("shuffles questions and mcq/multi_select options while omitting true_false optionOrders", () => {
    const shuffledTest: LoadedTest = {
      ...sampleMixedV2Test,
      settings: {
        ...sampleMixedV2Test.settings,
        shuffleQuestions: true,
        shuffleOptions: true,
      },
    };
    const zeroRng = () => 0;
    const order = prepareExamOrder(shuffledTest, zeroRng);

    expect(order.questionOrder).toHaveLength(4);
    expect(new Set(order.questionOrder)).toEqual(new Set(["q_mcq", "q_ms", "q_tf4", "q_tf3"]));
    expect(order.questionOrder).not.toEqual(["q_mcq", "q_ms", "q_tf4", "q_tf3"]);

    expect(new Set(order.optionOrders["q_mcq"])).toEqual(new Set(["$-1$", "$0$", "$1$", "$4$"]));
    expect(order.optionOrders["q_mcq"]).not.toEqual(["$-1$", "$0$", "$1$", "$4$"]);

    expect(new Set(order.optionOrders["q_ms"])).toEqual(
      new Set(["$2$", "$9$", "$13$", "$21$", "$29$"])
    );
    expect(order.optionOrders["q_ms"]).not.toEqual(["$2$", "$9$", "$13$", "$21$", "$29$"]);

    // true_false preserves canonical a/b/c/d order and does not populate optionOrders
    expect(order.optionOrders["q_tf4"]).toBeUndefined();
    expect(order.optionOrders["q_tf3"]).toBeUndefined();
  });
});

describe("getAnswerProgressStatus", () => {
  const mcq = sampleMixedV2Test.questions[0].question;
  const ms = sampleMixedV2Test.questions[1].question;
  const tf4 = sampleMixedV2Test.questions[2].question;

  it("classifies mcq and multi_select as unanswered or complete", () => {
    expect(getAnswerProgressStatus(mcq, undefined)).toBe("unanswered");
    expect(getAnswerProgressStatus(mcq, { type: "mcq", selected: "invalid" })).toBe("unanswered");
    expect(getAnswerProgressStatus(mcq, { type: "mcq", selected: "$4$" })).toBe("complete");

    expect(getAnswerProgressStatus(ms, undefined)).toBe("unanswered");
    expect(getAnswerProgressStatus(ms, { type: "multi_select", selected: [] })).toBe("unanswered");
    expect(getAnswerProgressStatus(ms, { type: "multi_select", selected: ["$2$"] })).toBe(
      "complete"
    );
  });

  it("classifies true_false as unanswered, partial, or complete", () => {
    expect(getAnswerProgressStatus(tf4, undefined)).toBe("unanswered");
    expect(getAnswerProgressStatus(tf4, { type: "true_false", responses: {} })).toBe("unanswered");
    expect(
      getAnswerProgressStatus(tf4, { type: "true_false", responses: { a: true, b: false } })
    ).toBe("partial");
    expect(
      getAnswerProgressStatus(tf4, {
        type: "true_false",
        responses: { a: true, b: false, c: true, d: false },
      })
    ).toBe("complete");
    // Ignores unknown statement IDs when counting completion
    expect(
      getAnswerProgressStatus(tf4, {
        type: "true_false",
        responses: { a: true, b: false, z: true },
      })
    ).toBe("partial");
  });
});

describe("gradeQuestion", () => {
  const ms = sampleMixedV2Test.questions[1].question;
  const tf4 = sampleMixedV2Test.questions[2].question;
  const tf3 = sampleMixedV2Test.questions[3].question;

  it("grades multi_select using exact set equality (all-or-nothing, order-independent)", () => {
    const exactDifferentOrder = gradeQuestion("q_ms", ms, {
      type: "multi_select",
      selected: ["$29$", "$2$", "$13$"],
    });
    expect(exactDifferentOrder).toMatchObject({
      status: "correct",
      correct: true,
      earnedPoints: 0.5,
      maxPoints: 0.5,
    });

    const missingOne = gradeQuestion("q_ms", ms, {
      type: "multi_select",
      selected: ["$2$", "$13$"],
    });
    expect(missingOne).toMatchObject({
      status: "incorrect",
      correct: false,
      earnedPoints: 0,
      maxPoints: 0.5,
    });

    const extraWrong = gradeQuestion("q_ms", ms, {
      type: "multi_select",
      selected: ["$2$", "$9$", "$13$", "$29$"],
    });
    expect(extraWrong).toMatchObject({
      status: "incorrect",
      correct: false,
      earnedPoints: 0,
      maxPoints: 0.5,
    });

    const unanswered = gradeQuestion("q_ms", ms, undefined);
    expect(unanswered).toMatchObject({
      status: "unanswered",
      correct: false,
      earnedPoints: 0,
      maxPoints: 0.5,
    });
  });

  it("applies MOET 2025 progressive scoring (0%, 10%, 25%, 50%, 100%) to 4-statement true_false", () => {
    // Unanswered -> 0
    expect(gradeQuestion("q_tf4", tf4, undefined)).toMatchObject({
      status: "unanswered",
      correct: false,
      earnedPoints: 0,
      maxPoints: 1,
    });

    // 0 right (all 4 wrong) -> 0
    expect(
      gradeQuestion("q_tf4", tf4, {
        type: "true_false",
        responses: { a: false, b: true, c: false, d: true },
      })
    ).toMatchObject({ status: "incorrect", correct: false, earnedPoints: 0 });

    // 1 right -> 10% (0.1)
    expect(
      gradeQuestion("q_tf4", tf4, {
        type: "true_false",
        responses: { a: true, b: true, c: false, d: true },
      })
    ).toMatchObject({ status: "partial", correct: false, earnedPoints: 0.1 });

    // 2 right (even with 2 unanswered) -> 25% (0.25)
    expect(
      gradeQuestion("q_tf4", tf4, {
        type: "true_false",
        responses: { a: true, b: false },
      })
    ).toMatchObject({ status: "partial", correct: false, earnedPoints: 0.25 });

    // 3 right -> 50% (0.5)
    expect(
      gradeQuestion("q_tf4", tf4, {
        type: "true_false",
        responses: { a: true, b: false, c: true, d: true },
      })
    ).toMatchObject({ status: "partial", correct: false, earnedPoints: 0.5 });

    // 4 right -> 100% (1.0)
    const full = gradeQuestion("q_tf4", tf4, {
      type: "true_false",
      responses: { a: true, b: false, c: true, d: false },
    });
    expect(full).toMatchObject({ status: "correct", correct: true, earnedPoints: 1, maxPoints: 1 });
    expect(full.statementResults).toHaveLength(4);
    expect(full.statementResults?.[0]).toMatchObject({
      id: "a",
      chosen: true,
      expected: true,
      correct: true,
      explanation: "Đúng.",
    });
  });

  it("falls back to proportional scoring when true_false statement count !== 4", () => {
    // 2 of 3 correct with points = 1.5 -> 1.0 point
    const graded = gradeQuestion("q_tf3", tf3, {
      type: "true_false",
      responses: { a: true, b: true, c: true },
    });
    expect(graded).toMatchObject({
      status: "partial",
      correct: false,
      earnedPoints: 1,
      maxPoints: 1.5,
    });
  });
});

describe("gradeExam", () => {
  it("preserves exact V1 10-point score parity for unweighted MCQ tests", () => {
    const answers: Record<string, StudentAnswer> = {
      q_1: { type: "mcq", selected: "played" },
      q_2: { type: "mcq", selected: "goes" },
    };
    const result = gradeExam({
      test: sampleV1Test,
      questionOrder: ["q_1", "q_2", "q_3"],
      answers,
      studentName: "Nguyen Van A",
      startedAt: "2026-12-18T10:00:00.000Z",
      submittedAt: "2026-12-18T10:02:15.000Z",
      submitReason: "manual",
    });

    expect(result.token).toBe("sample-past-simple");
    expect(result.testSubject).toBe("");
    expect(result.studentName).toBe("Nguyen Van A");
    expect(result.totalQuestions).toBe(3);
    expect(result.answeredCount).toBe(2);
    expect(result.correctCount).toBe(1);
    expect(result.partialCount).toBe(0);
    expect(result.earnedPoints).toBe(1);
    expect(result.totalPoints).toBe(3);
    expect(result.scoreOutOf10).toBe(3.33);
    expect(result.durationSeconds).toBe(135);
    expect(result.items[0]).toMatchObject({
      questionId: "q_1",
      status: "correct",
      correct: true,
      earnedPoints: 1,
      maxPoints: 1,
    });
    expect(result.items[1]).toMatchObject({
      questionId: "q_2",
      status: "incorrect",
      correct: false,
      earnedPoints: 0,
    });
    expect(result.items[2]).toMatchObject({
      questionId: "q_3",
      answer: null,
      status: "unanswered",
      correct: false,
      earnedPoints: 0,
    });
  });

  it("computes weighted raw points, partial counts, and 10-point Azota score for mixed V2 tests", () => {
    // Total points = 0.25 + 0.5 + 1 + 1.5 = 3.25
    // Earned = 0.25 (mcq) + 0.5 (ms) + 0.5 (tf4 3/4) + 1.0 (tf3 2/3) = 2.25
    // scoreOutOf10 = round((2.25 / 3.25) * 1000) / 100 = 6.92
    const result = gradeExam({
      test: sampleMixedV2Test,
      questionOrder: ["q_mcq", "q_ms", "q_tf4", "q_tf3"],
      answers: {
        q_mcq: { type: "mcq", selected: "$4$" },
        q_ms: { type: "multi_select", selected: ["$2$", "$13$", "$29$"] },
        q_tf4: { type: "true_false", responses: { a: true, b: false, c: true, d: true } },
        q_tf3: { type: "true_false", responses: { a: true, b: true, c: true } },
      },
      studentName: "Lê Minh Hoàng",
      startedAt: "2026-12-19T08:00:00.000Z",
      submittedAt: "2026-12-19T08:05:30.000Z",
      submitReason: "manual",
    });

    expect(result.testSubject).toBe("Tổng hợp");
    expect(result.totalQuestions).toBe(4);
    expect(result.answeredCount).toBe(4);
    expect(result.correctCount).toBe(2);
    expect(result.partialCount).toBe(2);
    expect(result.totalPoints).toBe(3.25);
    expect(result.earnedPoints).toBe(2.25);
    expect(result.scoreOutOf10).toBe(6.92);
    expect(result.durationSeconds).toBe(330);
  });

  it("awards 10 out of 10 when every question achieves full credit", () => {
    const result = gradeExam({
      test: sampleV1Test,
      questionOrder: ["q_1", "q_2", "q_3"],
      answers: {
        q_1: { type: "mcq", selected: "played" },
        q_2: { type: "mcq", selected: "went" },
        q_3: { type: "mcq", selected: "were" },
      },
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
  it("formats points compactly without floating-point artifacts", () => {
    expect(formatPoints(0)).toBe("0");
    expect(formatPoints(1)).toBe("1");
    expect(formatPoints(0.25)).toBe("0.25");
    expect(formatPoints(0.1 + 0.2)).toBe("0.3");
    expect(formatPoints(3.25)).toBe("3.25");
  });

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

  it("formats elapsed durations in Vietnamese", () => {
    expect(formatDuration(0)).toBe("0 giây");
    expect(formatDuration(42)).toBe("42 giây");
    expect(formatDuration(120)).toBe("2 phút");
    expect(formatDuration(135)).toBe("2 phút 15 giây");
    expect(formatDuration(3665)).toBe("1 giờ 1 phút 5 giây");
  });

  it("formats a Vietnamese plain-text summary with 10-point score, raw points, and breakdown", () => {
    const result = gradeExam({
      test: sampleMixedV2Test,
      questionOrder: ["q_mcq", "q_ms", "q_tf4", "q_tf3"],
      answers: {
        q_mcq: { type: "mcq", selected: "$4$" },
        q_tf4: { type: "true_false", responses: { a: true, b: false } },
      },
      studentName: "Trần Thị B",
      startedAt: "2026-12-19T10:00:00.000Z",
      submittedAt: "2026-12-19T10:03:05.000Z",
      submitReason: "timeout",
    });

    const summary = formatSummaryText(result);
    expect(summary).toContain("Đề thi: Đề mẫu tổng hợp — Toán & Hóa học");
    expect(summary).toContain("Môn học: Tổng hợp");
    expect(summary).toContain("Học sinh: Trần Thị B");
    expect(summary).toContain("1.54 / 10");
    expect(summary).toContain("0.5 / 3.25 điểm");
    expect(summary).toContain("1 / 4 câu đúng hoàn toàn");
    expect(summary).toContain("1 câu đạt điểm một phần");
    expect(summary).toContain("3 phút 5 giây");
    expect(summary).toContain("Tự động nộp khi hết giờ");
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

    nowMs = 10_500;
    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([2]);

    nowMs = 11_200;
    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([2, 1]);

    nowMs = 12_100;
    vi.advanceTimersByTime(1000);
    expect(ticks).toEqual([2, 1, 0]);
    expect(onExpire).toHaveBeenCalledTimes(1);

    stop();
  });
});
