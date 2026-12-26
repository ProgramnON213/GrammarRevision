import { describe, expect, it } from "vitest";
import type { GradedQuestion } from "@/utils/examSession";
import {
  computeTopicBreakdowns,
  formatClampedScoreOutOf10,
  getPerformanceBadge,
  getScoreRingMetrics,
} from "./scorecardAnalytics";

function makeGradedMcq(overrides: {
  id?: string;
  subject?: string;
  category?: string;
  earnedPoints?: number;
  maxPoints?: number;
  status?: GradedQuestion["status"];
}): GradedQuestion {
  const maxPoints = overrides.maxPoints ?? 1;
  const earnedPoints = overrides.earnedPoints ?? maxPoints;
  const status = overrides.status ?? (earnedPoints >= maxPoints ? "correct" : "incorrect");
  return {
    questionId: overrides.id ?? "q_1",
    question: {
      type: "mcq",
      ...(overrides.subject !== undefined ? { subject: overrides.subject } : {}),
      category: overrides.category ?? "Ngữ pháp",
      subcategory: "Cơ bản",
      question: "Câu hỏi mẫu?",
      options: ["A", "B"],
      correctAnswer: "A",
      explanation: "Giải thích.",
      points: maxPoints,
    },
    answer: { type: "mcq", selected: status === "correct" ? "A" : "B" },
    status,
    correct: status === "correct",
    earnedPoints,
    maxPoints,
  };
}

describe("getPerformanceBadge", () => {
  it("maps all 5 Vietnamese performance tiers at exact boundary thresholds", () => {
    expect(getPerformanceBadge(10)).toEqual({
      tier: "excellent",
      label: "Xuất sắc",
      tone: "ok",
    });
    expect(getPerformanceBadge(9)).toEqual({
      tier: "excellent",
      label: "Xuất sắc",
      tone: "ok",
    });
    expect(getPerformanceBadge(8.99)).toEqual({
      tier: "good",
      label: "Giỏi",
      tone: "ok",
    });
    expect(getPerformanceBadge(8)).toEqual({
      tier: "good",
      label: "Giỏi",
      tone: "ok",
    });
    expect(getPerformanceBadge(7.99)).toEqual({
      tier: "average",
      label: "Khá",
      tone: "accent",
    });
    expect(getPerformanceBadge(6.5)).toEqual({
      tier: "average",
      label: "Khá",
      tone: "accent",
    });
    expect(getPerformanceBadge(6.49)).toEqual({
      tier: "below_average",
      label: "Trung bình",
      tone: "warn",
    });
    expect(getPerformanceBadge(5)).toEqual({
      tier: "below_average",
      label: "Trung bình",
      tone: "warn",
    });
    expect(getPerformanceBadge(4.99)).toEqual({
      tier: "needs_improvement",
      label: "Cần cố gắng",
      tone: "bad",
    });
    expect(getPerformanceBadge(0)).toEqual({
      tier: "needs_improvement",
      label: "Cần cố gắng",
      tone: "bad",
    });
  });

  it("clamps out-of-range scores and guards non-finite values safely", () => {
    expect(getPerformanceBadge(15)).toEqual({
      tier: "excellent",
      label: "Xuất sắc",
      tone: "ok",
    });
    expect(getPerformanceBadge(-3)).toEqual({
      tier: "needs_improvement",
      label: "Cần cố gắng",
      tone: "bad",
    });
    expect(getPerformanceBadge(Number.NaN)).toEqual({
      tier: "needs_improvement",
      label: "Cần cố gắng",
      tone: "bad",
    });
    expect(getPerformanceBadge(Number.POSITIVE_INFINITY)).toEqual({
      tier: "needs_improvement",
      label: "Cần cố gắng",
      tone: "bad",
    });
    expect(getPerformanceBadge(Number.NEGATIVE_INFINITY)).toEqual({
      tier: "needs_improvement",
      label: "Cần cố gắng",
      tone: "bad",
    });
  });
});

describe("computeTopicBreakdowns", () => {
  it("returns empty array for empty items", () => {
    expect(computeTopicBreakdowns([], "Toán")).toEqual([]);
  });

  it("groups by category without subject prefix when all items match testSubject", () => {
    const items: GradedQuestion[] = [
      makeGradedMcq({ id: "q1", subject: "Tiếng Anh", category: "Tenses", earnedPoints: 1, maxPoints: 1 }),
      makeGradedMcq({ id: "q2", subject: "Tiếng Anh", category: "Tenses", earnedPoints: 0, maxPoints: 1 }),
      makeGradedMcq({ id: "q3", category: "Conditionals", earnedPoints: 0.5, maxPoints: 1, status: "partial" }),
    ];

    const breakdowns = computeTopicBreakdowns(items, "Tiếng Anh");
    expect(breakdowns).toHaveLength(2);
    expect(breakdowns[0]).toEqual({
      key: "Tiếng Anh::Tenses",
      label: "Tenses",
      subject: "Tiếng Anh",
      category: "Tenses",
      questionCount: 2,
      earnedPoints: 1,
      maxPoints: 2,
      accuracyPercent: 50,
      tone: "warn",
    });
    expect(breakdowns[1]).toEqual({
      key: "Tiếng Anh::Conditionals",
      label: "Conditionals",
      subject: "Tiếng Anh",
      category: "Conditionals",
      questionCount: 1,
      earnedPoints: 0.5,
      maxPoints: 1,
      accuracyPercent: 50,
      tone: "warn",
    });
  });

  it("formats 'Subject · Category' when multiple distinct subjects exist and falls back to category when subject is missing", () => {
    const items: GradedQuestion[] = [
      makeGradedMcq({ id: "q1", subject: "Hóa học", category: "Ester", earnedPoints: 0.5, maxPoints: 1, status: "partial" }),
      makeGradedMcq({ id: "q2", subject: "Toán", category: "Đạo hàm", earnedPoints: 1, maxPoints: 1 }),
      makeGradedMcq({ id: "q3", category: "Tổng hợp", earnedPoints: 0, maxPoints: 1 }),
    ];

    const breakdowns = computeTopicBreakdowns(items, "");
    expect(breakdowns.map((b) => b.label)).toEqual([
      "Toán · Đạo hàm",
      "Hóa học · Ester",
      "Tổng hợp",
    ]);
    expect(breakdowns[0].tone).toBe("ok");
    expect(breakdowns[1].tone).toBe("warn");
    expect(breakdowns[2].tone).toBe("bad");
    expect(breakdowns[2].subject).toBeUndefined();
  });

  it("prefixes subject when item subject differs from non-empty testSubject", () => {
    const items: GradedQuestion[] = [
      makeGradedMcq({ id: "q1", subject: "Vật lý", category: "Dao động", earnedPoints: 0.7, maxPoints: 1 }),
    ];
    const breakdowns = computeTopicBreakdowns(items, "Khoa học tự nhiên");
    expect(breakdowns[0].label).toBe("Vật lý · Dao động");
    expect(breakdowns[0].accuracyPercent).toBe(70);
    expect(breakdowns[0].tone).toBe("accent");
  });

  it("guards maxPoints <= 0 and sorts deterministically by accuracy desc, maxPoints desc, label vi locale", () => {
    const items: GradedQuestion[] = [
      makeGradedMcq({ id: "q1", category: "Chủ đề B", earnedPoints: 1, maxPoints: 1 }),
      makeGradedMcq({ id: "q2", category: "Chủ đề A", earnedPoints: 2, maxPoints: 2 }),
      makeGradedMcq({ id: "q3", category: "Chủ đề C", earnedPoints: 1, maxPoints: 1 }),
      makeGradedMcq({ id: "q4", category: "Điểm 0", earnedPoints: 0, maxPoints: 0 }),
    ];

    const breakdowns = computeTopicBreakdowns(items, "Toán");
    expect(breakdowns.map((b) => b.label)).toEqual([
      "Chủ đề A",
      "Chủ đề B",
      "Chủ đề C",
      "Điểm 0",
    ]);
    expect(breakdowns[3].accuracyPercent).toBe(0);
    expect(breakdowns[3].tone).toBe("bad");
  });

  it("assigns exact accuracy tone boundaries (>=80 ok, >=60 accent, >=40 warn, <40 bad)", () => {
    const items: GradedQuestion[] = [
      makeGradedMcq({ id: "q1", category: "T80", earnedPoints: 0.8, maxPoints: 1 }),
      makeGradedMcq({ id: "q2", category: "T79", earnedPoints: 0.79, maxPoints: 1 }),
      makeGradedMcq({ id: "q3", category: "T60", earnedPoints: 0.6, maxPoints: 1 }),
      makeGradedMcq({ id: "q4", category: "T59", earnedPoints: 0.59, maxPoints: 1 }),
      makeGradedMcq({ id: "q5", category: "T40", earnedPoints: 0.4, maxPoints: 1 }),
      makeGradedMcq({ id: "q6", category: "T39", earnedPoints: 0.39, maxPoints: 1 }),
    ];

    const byCat = Object.fromEntries(
      computeTopicBreakdowns(items, "Toán").map((b) => [b.category, b.tone])
    );
    expect(byCat).toEqual({
      T80: "ok",
      T79: "accent",
      T60: "accent",
      T59: "warn",
      T40: "warn",
      T39: "bad",
    });
  });
});

describe("getScoreRingMetrics", () => {
  it("computes circumference, dashOffset, clamped score, and semantic tone", () => {
    const metrics = getScoreRingMetrics(8.25);
    const expectedCircumference = 2 * Math.PI * 40;
    expect(metrics.clampedScore).toBe(8.25);
    expect(metrics.radius).toBe(40);
    expect(metrics.circumference).toBeCloseTo(expectedCircumference, 5);
    expect(metrics.dashOffset).toBeCloseTo(expectedCircumference * (1 - 0.825), 5);
    expect(metrics.tone).toBe("ok");

    expect(getScoreRingMetrics(7).tone).toBe("accent");
    expect(getScoreRingMetrics(5.5).tone).toBe("warn");
    expect(getScoreRingMetrics(4).tone).toBe("bad");
  });

  it("clamps scores and guards invalid/non-positive radius", () => {
    const high = getScoreRingMetrics(14, 30);
    expect(high.clampedScore).toBe(10);
    expect(high.dashOffset).toBeCloseTo(0, 5);
    expect(high.tone).toBe("ok");

    const nanScore = getScoreRingMetrics(Number.NaN, 40);
    expect(nanScore.clampedScore).toBe(0);
    expect(nanScore.dashOffset).toBeCloseTo(nanScore.circumference, 5);
    expect(nanScore.tone).toBe("bad");

    expect(getScoreRingMetrics(8, 0)).toEqual({
      clampedScore: 8,
      radius: 0,
      circumference: 0,
      dashOffset: 0,
      tone: "ok",
    });

    expect(getScoreRingMetrics(8, -10)).toEqual({
      clampedScore: 8,
      radius: 0,
      circumference: 0,
      dashOffset: 0,
      tone: "ok",
    });

    expect(getScoreRingMetrics(8, Number.NaN)).toEqual({
      clampedScore: 8,
      radius: 0,
      circumference: 0,
      dashOffset: 0,
      tone: "ok",
    });
  });
});

describe("formatClampedScoreOutOf10", () => {
  it("clamps and rounds to 2 decimals consistently for ring and summary display", () => {
    expect(formatClampedScoreOutOf10(8.333333)).toBe("8.33");
    expect(formatClampedScoreOutOf10(10)).toBe("10.0");
    expect(formatClampedScoreOutOf10(14.7)).toBe("10.0");
    expect(formatClampedScoreOutOf10(-2)).toBe("0.0");
    expect(formatClampedScoreOutOf10(Number.NaN)).toBe("0.0");
  });
});
