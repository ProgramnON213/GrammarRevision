import type { Question, QuestionId } from "@/types/grammar";
import type { LoadedTest, TestToken } from "@/types/test";

export type SubmitReason = "manual" | "timeout";

export type GradedQuestion = {
  questionId: QuestionId;
  question: Question;
  chosen: string | null;
  correct: boolean;
};

export type ExamResult = {
  token: TestToken;
  testTitle: string;
  studentName: string;
  startedAt: string;
  submittedAt: string;
  submitReason: SubmitReason;
  durationSeconds: number;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  scoreOutOf10: number;
  items: GradedQuestion[];
};

export type PreparedExamOrder = {
  questionOrder: QuestionId[];
  optionOrders: Record<QuestionId, string[]>;
};

export function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function prepareExamOrder(
  test: LoadedTest,
  rng: () => number = Math.random
): PreparedExamOrder {
  const rawIds = test.questions.map((q) => q.id);
  const questionOrder = test.settings.shuffleQuestions
    ? shuffleWithRng(rawIds, rng)
    : rawIds;

  const optionOrders: Record<QuestionId, string[]> = {};
  for (const q of test.questions) {
    const rawOptions = q.question.type === "true_false" ? [] : q.question.options;
    optionOrders[q.id] = test.settings.shuffleOptions
      ? shuffleWithRng(rawOptions, rng)
      : [...rawOptions];
  }

  return { questionOrder, optionOrders };
}

export function gradeExam(params: {
  test: LoadedTest;
  questionOrder: QuestionId[];
  answers: Record<QuestionId, string>;
  studentName: string;
  startedAt: string;
  submittedAt: string;
  submitReason: SubmitReason;
}): ExamResult {
  const byId = new Map(params.test.questions.map((q) => [q.id, q.question]));
  const items: GradedQuestion[] = [];
  let answeredCount = 0;
  let correctCount = 0;

  for (const questionId of params.questionOrder) {
    const question = byId.get(questionId);
    if (!question) continue;
    const rawChosen = params.answers[questionId];
    const chosen = typeof rawChosen === "string" ? rawChosen : null;
    if (chosen !== null) answeredCount += 1;
    const correct = question.type === "mcq" ? chosen === question.correctAnswer : false;
    if (correct) correctCount += 1;
    items.push({ questionId, question, chosen, correct });
  }

  const totalQuestions = items.length;
  const scoreOutOf10 =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 1000) / 100 : 0;

  const startedMs = Date.parse(params.startedAt);
  const submittedMs = Date.parse(params.submittedAt);
  const durationSeconds =
    Number.isFinite(startedMs) && Number.isFinite(submittedMs)
      ? Math.max(0, Math.round((submittedMs - startedMs) / 1000))
      : 0;

  return {
    token: params.test.token,
    testTitle: params.test.title,
    studentName: params.studentName.trim(),
    startedAt: params.startedAt,
    submittedAt: params.submittedAt,
    submitReason: params.submitReason,
    durationSeconds,
    totalQuestions,
    answeredCount,
    correctCount,
    scoreOutOf10,
    items,
  };
}

export function formatScoreOutOf10(score: number): string {
  return Number.isInteger(score) ? score.toFixed(1) : String(score);
}

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatRemainingTime(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${padTwo(hours)}:${padTwo(minutes)}:${padTwo(seconds)}`;
  }
  return `${padTwo(minutes)}:${padTwo(seconds)}`;
}

export function startCountdown(
  endMs: number,
  onSecondChange: (seconds: number) => void,
  onExpire: () => void,
  now: () => number = Date.now
): () => void {
  let lastSeconds: number | null = null;
  let expired = false;

  const tick = () => {
    const leftMs = endMs - now();
    if (leftMs <= 0) {
      if (lastSeconds !== 0) {
        lastSeconds = 0;
        onSecondChange(0);
      }
      if (!expired) {
        expired = true;
        onExpire();
      }
      return;
    }

    const nextSeconds = Math.ceil(leftMs / 1000);
    if (nextSeconds !== lastSeconds) {
      lastSeconds = nextSeconds;
      onSecondChange(nextSeconds);
    }
  };

  tick();
  const intervalId = setInterval(tick, 250);
  return () => clearInterval(intervalId);
}

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
  return parts.join(" ");
}

export function formatSummaryText(result: ExamResult): string {
  const lines = [
    `Test: ${result.testTitle}`,
    ...(result.studentName ? [`Student: ${result.studentName}`] : []),
    `Score: ${formatScoreOutOf10(result.scoreOutOf10)} / 10 (${result.correctCount} / ${result.totalQuestions} correct)`,
    `Time taken: ${formatDuration(result.durationSeconds)}`,
    `Submitted: ${new Date(result.submittedAt).toLocaleString()}`,
    ...(result.submitReason === "timeout" ? ["Note: Auto-submitted when timer expired"] : []),
  ];
  return lines.join("\n");
}
