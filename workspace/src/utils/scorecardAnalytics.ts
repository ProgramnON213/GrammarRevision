import { formatScoreOutOf10, roundPoints, type GradedQuestion } from "@/utils/examSession";

export type SemanticTone = "ok" | "accent" | "warn" | "bad";

export type PerformanceTier =
  | "excellent"
  | "good"
  | "average"
  | "below_average"
  | "needs_improvement";

export type PerformanceBadge = {
  tier: PerformanceTier;
  label: string;
  tone: SemanticTone;
};

export type TopicBreakdown = {
  key: string;
  label: string;
  subject?: string;
  category: string;
  questionCount: number;
  earnedPoints: number;
  maxPoints: number;
  accuracyPercent: number;
  tone: SemanticTone;
};

export type ScoreRingMetrics = {
  clampedScore: number;
  radius: number;
  circumference: number;
  dashOffset: number;
  tone: SemanticTone;
};

function clampScoreOutOf10(scoreOutOf10: number): number {
  if (!Number.isFinite(scoreOutOf10)) return 0;
  return Math.min(10, Math.max(0, scoreOutOf10));
}

export function formatClampedScoreOutOf10(scoreOutOf10: number): string {
  const clamped = clampScoreOutOf10(scoreOutOf10);
  const rounded = Math.round(clamped * 100) / 100;
  return formatScoreOutOf10(rounded);
}

function getAccuracyTone(accuracyPercent: number): SemanticTone {
  if (accuracyPercent >= 80) return "ok";
  if (accuracyPercent >= 60) return "accent";
  if (accuracyPercent >= 40) return "warn";
  return "bad";
}

export function getPerformanceBadge(scoreOutOf10: number): PerformanceBadge {
  const score = clampScoreOutOf10(scoreOutOf10);
  if (score >= 9) {
    return { tier: "excellent", label: "Xuất sắc", tone: "ok" };
  }
  if (score >= 8) {
    return { tier: "good", label: "Giỏi", tone: "ok" };
  }
  if (score >= 6.5) {
    return { tier: "average", label: "Khá", tone: "accent" };
  }
  if (score >= 5) {
    return { tier: "below_average", label: "Trung bình", tone: "warn" };
  }
  return { tier: "needs_improvement", label: "Cần cố gắng", tone: "bad" };
}

export function computeTopicBreakdowns(
  items: readonly GradedQuestion[],
  testSubject?: string
): TopicBreakdown[] {
  if (items.length === 0) return [];

  const normalizedTestSubject = testSubject?.trim() || "";
  const distinctSubjects = new Set<string>();
  const groupMap = new Map<
    string,
    {
      key: string;
      subject: string;
      category: string;
      questionCount: number;
      earnedPoints: number;
      maxPoints: number;
    }
  >();

  for (const item of items) {
    const subject = item.question.subject?.trim() || normalizedTestSubject || "";
    const category = item.question.category.trim();
    const key = `${subject}::${category}`;

    if (subject.length > 0) {
      distinctSubjects.add(subject);
    }

    const existing = groupMap.get(key);
    const earned = Number.isFinite(item.earnedPoints) ? item.earnedPoints : 0;
    const max = Number.isFinite(item.maxPoints) ? item.maxPoints : 0;

    if (existing) {
      existing.questionCount += 1;
      existing.earnedPoints += earned;
      existing.maxPoints += max;
    } else {
      groupMap.set(key, {
        key,
        subject,
        category,
        questionCount: 1,
        earnedPoints: earned,
        maxPoints: max,
      });
    }
  }

  const groups = Array.from(groupMap.values());
  const showSubjectPrefix =
    distinctSubjects.size > 1 ||
    (normalizedTestSubject.length > 0 &&
      groups.some((group) => group.subject.length > 0 && group.subject !== normalizedTestSubject));

  return groups
    .map((group): TopicBreakdown => {
      const earnedPoints = roundPoints(group.earnedPoints);
      const maxPoints = roundPoints(group.maxPoints);
      const accuracyPercent =
        maxPoints > 0
          ? Math.min(100, Math.max(0, Math.round((earnedPoints / maxPoints) * 100)))
          : 0;
      const label =
        showSubjectPrefix && group.subject
          ? `${group.subject} · ${group.category}`
          : group.category;

      return {
        key: group.key,
        label,
        ...(group.subject ? { subject: group.subject } : {}),
        category: group.category,
        questionCount: group.questionCount,
        earnedPoints,
        maxPoints,
        accuracyPercent,
        tone: getAccuracyTone(accuracyPercent),
      };
    })
    .sort(
      (a, b) =>
        b.accuracyPercent - a.accuracyPercent ||
        b.maxPoints - a.maxPoints ||
        a.label.localeCompare(b.label, "vi")
    );
}

export function getScoreRingMetrics(
  scoreOutOf10: number,
  radius = 40
): ScoreRingMetrics {
  const clampedScore = clampScoreOutOf10(scoreOutOf10);
  const tone = getPerformanceBadge(clampedScore).tone;

  if (!Number.isFinite(radius) || radius <= 0) {
    return {
      clampedScore,
      radius: 0,
      circumference: 0,
      dashOffset: 0,
      tone,
    };
  }

  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedScore / 10);

  return {
    clampedScore,
    radius,
    circumference,
    dashOffset,
    tone,
  };
}
