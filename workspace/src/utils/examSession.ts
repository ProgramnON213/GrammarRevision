import type { Question, QuestionId, TrueFalseQuestion } from "@/types/grammar";
import type { LoadedTest, TestToken } from "@/types/test";
import { getQuestionPoints } from "@/utils/questionValidation";

export type SubmitReason = "manual" | "timeout";

export type McqAnswer = {
  type: "mcq";
  selected: string;
};

export type MultiSelectAnswer = {
  type: "multi_select";
  selected: string[];
};

export type TrueFalseAnswer = {
  type: "true_false";
  responses: Record<string, boolean>;
};

export type StudentAnswer = McqAnswer | MultiSelectAnswer | TrueFalseAnswer;

export type AnswerProgressStatus = "unanswered" | "partial" | "complete";
export type GradedItemStatus = "correct" | "partial" | "incorrect" | "unanswered";

export type GradedTrueFalseStatement = {
  id: string;
  text: string;
  chosen: boolean | null;
  expected: boolean;
  correct: boolean;
  explanation?: string;
};

export type GradedQuestion = {
  questionId: QuestionId;
  question: Question;
  answer: StudentAnswer | null;
  status: GradedItemStatus;
  correct: boolean;
  earnedPoints: number;
  maxPoints: number;
  statementResults?: GradedTrueFalseStatement[];
};

export type ExamResult = {
  token: TestToken;
  testTitle: string;
  testSubject: string;
  studentName: string;
  startedAt: string;
  submittedAt: string;
  submitReason: SubmitReason;
  durationSeconds: number;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  partialCount: number;
  earnedPoints: number;
  totalPoints: number;
  scoreOutOf10: number;
  items: GradedQuestion[];
};

export type PreparedExamOrder = {
  questionOrder: QuestionId[];
  optionOrders: Record<QuestionId, string[]>;
};

const MOET_4_STATEMENT_RATIOS = [0, 0.1, 0.25, 0.5, 1] as const;

export function roundPoints(value: number): number {
  const rounded = Math.round(value * 10_000) / 10_000;
  return rounded === 0 ? 0 : rounded;
}

export function formatPoints(value: number): string {
  return String(roundPoints(value));
}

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
    if (q.question.type === "true_false") continue;
    const rawOptions = q.question.options;
    optionOrders[q.id] = test.settings.shuffleOptions
      ? shuffleWithRng(rawOptions, rng)
      : [...rawOptions];
  }

  return { questionOrder, optionOrders };
}

export function getTrueFalseAnsweredCount(
  question: TrueFalseQuestion,
  answer: StudentAnswer | undefined
): number {
  if (!answer || answer.type !== "true_false") return 0;
  let count = 0;
  for (const stmt of question.statements) {
    if (typeof answer.responses[stmt.id] === "boolean") {
      count += 1;
    }
  }
  return count;
}

export function getAnswerProgressStatus(
  question: Question,
  answer: StudentAnswer | undefined
): AnswerProgressStatus {
  if (!answer || answer.type !== question.type) return "unanswered";

  if (question.type === "mcq") {
    return answer.type === "mcq" && question.options.includes(answer.selected)
      ? "complete"
      : "unanswered";
  }

  if (question.type === "multi_select") {
    const validSet = new Set(question.options);
    const hasValidSelection =
      answer.type === "multi_select" && answer.selected.some((opt) => validSet.has(opt));
    return hasValidSelection ? "complete" : "unanswered";
  }

  const answeredStatements = getTrueFalseAnsweredCount(question, answer);
  if (answeredStatements === 0) return "unanswered";
  if (answeredStatements < question.statements.length) return "partial";
  return "complete";
}

export function gradeQuestion(
  questionId: QuestionId,
  question: Question,
  rawAnswer: StudentAnswer | undefined
): GradedQuestion {
  const maxPoints = roundPoints(getQuestionPoints(question));

  if (question.type === "mcq") {
    const isValid =
      rawAnswer?.type === "mcq" && question.options.includes(rawAnswer.selected);
    const answer: McqAnswer | null = isValid
      ? { type: "mcq", selected: rawAnswer.selected }
      : null;

    if (!answer) {
      return {
        questionId,
        question,
        answer: null,
        status: "unanswered",
        correct: false,
        earnedPoints: 0,
        maxPoints,
      };
    }

    const correct = answer.selected === question.correctAnswer;
    return {
      questionId,
      question,
      answer,
      status: correct ? "correct" : "incorrect",
      correct,
      earnedPoints: correct ? maxPoints : 0,
      maxPoints,
    };
  }

  if (question.type === "multi_select") {
    const validOptions = new Set(question.options);
    const uniqueSelected: string[] = [];
    if (rawAnswer?.type === "multi_select") {
      const seen = new Set<string>();
      for (const opt of rawAnswer.selected) {
        if (validOptions.has(opt) && !seen.has(opt)) {
          seen.add(opt);
          uniqueSelected.push(opt);
        }
      }
    }

    if (uniqueSelected.length === 0) {
      return {
        questionId,
        question,
        answer: null,
        status: "unanswered",
        correct: false,
        earnedPoints: 0,
        maxPoints,
      };
    }

    const chosenSet = new Set(uniqueSelected);
    const expectedSet = new Set(question.correctAnswers);
    const correct =
      chosenSet.size === expectedSet.size &&
      question.correctAnswers.every((opt) => chosenSet.has(opt));

    return {
      questionId,
      question,
      answer: { type: "multi_select", selected: uniqueSelected },
      status: correct ? "correct" : "incorrect",
      correct,
      earnedPoints: correct ? maxPoints : 0,
      maxPoints,
    };
  }

  // Vietnamese Đúng / Sai (true_false)
  const validResponses: Record<string, boolean> = {};
  let answeredStatements = 0;
  let correctStatements = 0;

  const statementResults: GradedTrueFalseStatement[] = question.statements.map((stmt) => {
    const rawVal =
      rawAnswer?.type === "true_false" ? rawAnswer.responses[stmt.id] : undefined;
    const chosen = typeof rawVal === "boolean" ? rawVal : null;
    if (chosen !== null) {
      validResponses[stmt.id] = chosen;
      answeredStatements += 1;
    }
    const isCorrect = chosen !== null && chosen === stmt.correct;
    if (isCorrect) correctStatements += 1;

    return {
      id: stmt.id,
      text: stmt.text,
      chosen,
      expected: stmt.correct,
      correct: isCorrect,
      ...(stmt.explanation ? { explanation: stmt.explanation } : {}),
    };
  });

  const statementCount = question.statements.length;
  const ratio =
    statementCount === 4
      ? MOET_4_STATEMENT_RATIOS[correctStatements]
      : statementCount > 0
        ? correctStatements / statementCount
        : 0;
  const earnedPoints = roundPoints(maxPoints * ratio);

  let status: GradedItemStatus;
  if (answeredStatements === 0) {
    status = "unanswered";
  } else if (correctStatements === statementCount) {
    status = "correct";
  } else if (earnedPoints > 0) {
    status = "partial";
  } else {
    status = "incorrect";
  }

  return {
    questionId,
    question,
    answer: answeredStatements > 0 ? { type: "true_false", responses: validResponses } : null,
    status,
    correct: status === "correct",
    earnedPoints,
    maxPoints,
    statementResults,
  };
}

export function gradeExam(params: {
  test: LoadedTest;
  questionOrder: QuestionId[];
  answers: Record<QuestionId, StudentAnswer>;
  studentName: string;
  startedAt: string;
  submittedAt: string;
  submitReason: SubmitReason;
}): ExamResult {
  const byId = new Map(params.test.questions.map((q) => [q.id, q.question]));
  const items: GradedQuestion[] = [];
  let answeredCount = 0;
  let correctCount = 0;
  let partialCount = 0;
  let earnedSum = 0;
  let totalSum = 0;

  for (const questionId of params.questionOrder) {
    const question = byId.get(questionId);
    if (!question) continue;
    const graded = gradeQuestion(questionId, question, params.answers[questionId]);
    if (graded.status !== "unanswered") answeredCount += 1;
    if (graded.status === "correct") correctCount += 1;
    if (graded.status === "partial") partialCount += 1;
    earnedSum += graded.earnedPoints;
    totalSum += graded.maxPoints;
    items.push(graded);
  }

  const totalQuestions = items.length;
  const earnedPoints = roundPoints(earnedSum);
  const totalPoints = roundPoints(totalSum);
  const scoreOutOf10 =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 1000) / 100 : 0;

  const startedMs = Date.parse(params.startedAt);
  const submittedMs = Date.parse(params.submittedAt);
  const durationSeconds =
    Number.isFinite(startedMs) && Number.isFinite(submittedMs)
      ? Math.max(0, Math.round((submittedMs - startedMs) / 1000))
      : 0;

  return {
    token: params.test.token,
    testTitle: params.test.title,
    testSubject: params.test.subject,
    studentName: params.studentName.trim(),
    startedAt: params.startedAt,
    submittedAt: params.submittedAt,
    submitReason: params.submitReason,
    durationSeconds,
    totalQuestions,
    answeredCount,
    correctCount,
    partialCount,
    earnedPoints,
    totalPoints,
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
  if (hours > 0) parts.push(`${hours} giờ`);
  if (minutes > 0) parts.push(`${minutes} phút`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs} giây`);
  return parts.join(" ");
}

export function formatSummaryText(result: ExamResult): string {
  const partialSuffix =
    result.partialCount > 0 ? `, ${result.partialCount} câu đạt điểm một phần` : "";
  const lines = [
    `Đề thi: ${result.testTitle}`,
    ...(result.testSubject ? [`Môn học: ${result.testSubject}`] : []),
    ...(result.studentName ? [`Học sinh: ${result.studentName}`] : []),
    `Điểm: ${formatScoreOutOf10(result.scoreOutOf10)} / 10 (${formatPoints(result.earnedPoints)} / ${formatPoints(result.totalPoints)} điểm)`,
    `Kết quả: ${result.correctCount} / ${result.totalQuestions} câu đúng hoàn toàn${partialSuffix}`,
    `Thời gian làm bài: ${formatDuration(result.durationSeconds)}`,
    `Nộp lúc: ${new Date(result.submittedAt).toLocaleString("vi-VN")}`,
    ...(result.submitReason === "timeout"
      ? ["Ghi chú: Tự động nộp khi hết giờ"]
      : []),
  ];
  return lines.join("\n");
}
