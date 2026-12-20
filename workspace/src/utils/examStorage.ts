import type { ParsedQuestion, Question, QuestionId } from "@/types/grammar";
import type { TestToken } from "@/types/test";
import type {
  ExamResult,
  GradedItemStatus,
  GradedQuestion,
  GradedTrueFalseStatement,
  StudentAnswer,
} from "@/utils/examSession";
import { isPlainObject, normalizeQuestion } from "@/utils/questionValidation";

const EXAM_STORAGE_PREFIX = "azota-exam-v2:";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type ExamDraftRecord = {
  version: 2;
  status: "in_progress";
  token: TestToken;
  studentName: string;
  questionOrder: QuestionId[];
  optionOrders: Record<QuestionId, string[]>;
  answers: Record<QuestionId, StudentAnswer>;
  flaggedIds: QuestionId[];
  currentIndex: number;
  startedAt: string;
  endsAt: string | null;
  attemptCount: number;
};

export type ExamSubmittedRecord = {
  version: 2;
  status: "submitted";
  token: TestToken;
  result: ExamResult;
  attemptCount: number;
};

export type StoredExamState = ExamDraftRecord | ExamSubmittedRecord;

const VALID_GRADED_STATUSES: ReadonlySet<string> = new Set([
  "correct",
  "partial",
  "incorrect",
  "unanswered",
]);

function isValidIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getExamStorageKey(token: TestToken): string {
  return `${EXAM_STORAGE_PREFIX}${token}`;
}

function hasSameOptions(actual: readonly string[], expected: readonly string[]): boolean {
  if (actual.length !== expected.length) return false;
  const expectedSet = new Set(expected);
  if (expectedSet.size !== expected.length) return false;
  const seen = new Set<string>();
  for (const opt of actual) {
    if (!expectedSet.has(opt) || seen.has(opt)) return false;
    seen.add(opt);
  }
  return true;
}

function sanitizeStudentAnswer(raw: unknown, question: Question): StudentAnswer | null {
  if (!isPlainObject(raw) || raw.type !== question.type) return null;

  if (question.type === "mcq") {
    if (typeof raw.selected !== "string" || !question.options.includes(raw.selected)) {
      return null;
    }
    return { type: "mcq", selected: raw.selected };
  }

  if (question.type === "multi_select") {
    if (!Array.isArray(raw.selected)) return null;
    const validOptions = new Set(question.options);
    const seen = new Set<string>();
    const selected: string[] = [];
    for (const item of raw.selected) {
      if (typeof item === "string" && validOptions.has(item) && !seen.has(item)) {
        seen.add(item);
        selected.push(item);
      }
    }
    return selected.length > 0 ? { type: "multi_select", selected } : null;
  }

  if (!isPlainObject(raw.responses)) return null;
  const validStmtIds = new Set(question.statements.map((s) => s.id));
  const responses: Record<string, boolean> = {};
  let count = 0;
  for (const [stmtId, val] of Object.entries(raw.responses)) {
    if (validStmtIds.has(stmtId) && typeof val === "boolean") {
      responses[stmtId] = val;
      count += 1;
    }
  }
  return count > 0 ? { type: "true_false", responses } : null;
}

function parseDraftRecord(
  raw: Record<string, unknown>,
  token: TestToken,
  expectedQuestions: readonly ParsedQuestion[]
): ExamDraftRecord | null {
  if (!Array.isArray(raw.questionOrder)) return null;
  if (raw.questionOrder.length !== expectedQuestions.length) return null;

  const questionById = new Map<QuestionId, Question>(
    expectedQuestions.map((pq) => [pq.id, pq.question])
  );
  const seenOrder = new Set<string>();
  const questionOrder: QuestionId[] = [];
  for (const id of raw.questionOrder) {
    if (typeof id !== "string" || !questionById.has(id) || seenOrder.has(id)) {
      return null;
    }
    seenOrder.add(id);
    questionOrder.push(id);
  }

  if (!isPlainObject(raw.optionOrders)) return null;
  const optionOrders: Record<QuestionId, string[]> = {};
  for (const id of questionOrder) {
    const question = questionById.get(id)!;
    if (question.type === "true_false") continue;

    const opts = raw.optionOrders[id];
    if (!Array.isArray(opts) || !opts.every((o) => typeof o === "string")) {
      return null;
    }
    if (!hasSameOptions(opts, question.options)) {
      return null;
    }
    optionOrders[id] = opts;
  }

  if (!isPlainObject(raw.answers)) return null;
  const answers: Record<QuestionId, StudentAnswer> = {};
  for (const [key, val] of Object.entries(raw.answers)) {
    const question = questionById.get(key);
    if (!question) continue;
    const sanitized = sanitizeStudentAnswer(val, question);
    if (sanitized) {
      answers[key] = sanitized;
    }
  }

  if (!Array.isArray(raw.flaggedIds)) return null;
  const flaggedSeen = new Set<string>();
  const flaggedIds: QuestionId[] = [];
  for (const id of raw.flaggedIds) {
    if (typeof id === "string" && questionById.has(id) && !flaggedSeen.has(id)) {
      flaggedSeen.add(id);
      flaggedIds.push(id);
    }
  }

  if (!isValidIsoDate(raw.startedAt)) return null;
  const endsAt = raw.endsAt === null ? null : isValidIsoDate(raw.endsAt) ? raw.endsAt : undefined;
  if (endsAt === undefined) return null;

  const rawIndex =
    typeof raw.currentIndex === "number" && Number.isInteger(raw.currentIndex)
      ? raw.currentIndex
      : 0;
  const currentIndex = Math.min(Math.max(0, rawIndex), Math.max(0, questionOrder.length - 1));
  const studentName = typeof raw.studentName === "string" ? raw.studentName : "";
  const attemptCount = isPositiveInt(raw.attemptCount) ? raw.attemptCount : 1;

  return {
    version: 2,
    status: "in_progress",
    token,
    studentName,
    questionOrder,
    optionOrders,
    answers,
    flaggedIds,
    currentIndex,
    startedAt: raw.startedAt,
    endsAt,
    attemptCount,
  };
}

function parseStatementResults(
  rawStatements: unknown,
  expectedCount: number
): GradedTrueFalseStatement[] | null {
  if (!Array.isArray(rawStatements) || rawStatements.length !== expectedCount) {
    return null;
  }

  const parsed: GradedTrueFalseStatement[] = [];
  for (const rawStmt of rawStatements) {
    if (!isPlainObject(rawStmt)) return null;
    if (typeof rawStmt.id !== "string" || rawStmt.id.length === 0) return null;
    if (typeof rawStmt.text !== "string") return null;
    if (rawStmt.chosen !== null && typeof rawStmt.chosen !== "boolean") return null;
    if (typeof rawStmt.expected !== "boolean") return null;
    if (typeof rawStmt.correct !== "boolean") return null;
    if (rawStmt.explanation !== undefined && typeof rawStmt.explanation !== "string") {
      return null;
    }

    parsed.push({
      id: rawStmt.id,
      text: rawStmt.text,
      chosen: rawStmt.chosen,
      expected: rawStmt.expected,
      correct: rawStmt.correct,
      ...(rawStmt.explanation !== undefined ? { explanation: rawStmt.explanation } : {}),
    });
  }

  return parsed;
}

function parseGradedItems(rawItems: unknown): GradedQuestion[] | null {
  if (!Array.isArray(rawItems)) return null;
  const items: GradedQuestion[] = [];

  for (const rawItem of rawItems) {
    if (!isPlainObject(rawItem)) return null;
    if (typeof rawItem.questionId !== "string" || rawItem.questionId.length === 0) return null;
    if (typeof rawItem.status !== "string" || !VALID_GRADED_STATUSES.has(rawItem.status)) {
      return null;
    }
    if (typeof rawItem.correct !== "boolean") return null;
    if (
      !isNonNegativeFiniteNumber(rawItem.earnedPoints) ||
      !isNonNegativeFiniteNumber(rawItem.maxPoints) ||
      rawItem.maxPoints <= 0 ||
      rawItem.earnedPoints > rawItem.maxPoints
    ) {
      return null;
    }

    const normalized = normalizeQuestion(rawItem.question);
    if (!normalized.ok) return null;
    const question = normalized.question;

    let answer: StudentAnswer | null = null;
    if (rawItem.answer !== null) {
      answer = sanitizeStudentAnswer(rawItem.answer, question);
      if (!answer) return null;
    }

    let statementResults: GradedTrueFalseStatement[] | undefined;
    if (question.type === "true_false") {
      const parsedStmts = parseStatementResults(
        rawItem.statementResults,
        question.statements.length
      );
      if (!parsedStmts) return null;
      statementResults = parsedStmts;
    } else if (rawItem.statementResults !== undefined) {
      return null;
    }

    items.push({
      questionId: rawItem.questionId,
      question,
      answer,
      status: rawItem.status as GradedItemStatus,
      correct: rawItem.correct,
      earnedPoints: rawItem.earnedPoints,
      maxPoints: rawItem.maxPoints,
      ...(statementResults ? { statementResults } : {}),
    });
  }

  return items;
}

function parseSubmittedRecord(
  raw: Record<string, unknown>,
  token: TestToken,
  expectedQuestions: readonly ParsedQuestion[]
): ExamSubmittedRecord | null {
  if (!isPlainObject(raw.result)) return null;
  const r = raw.result;
  if (
    r.token !== token ||
    typeof r.testTitle !== "string" ||
    typeof r.testSubject !== "string" ||
    typeof r.studentName !== "string" ||
    !isValidIsoDate(r.startedAt) ||
    !isValidIsoDate(r.submittedAt) ||
    (r.submitReason !== "manual" && r.submitReason !== "timeout") ||
    !isNonNegativeFiniteNumber(r.durationSeconds) ||
    !isNonNegativeInt(r.totalQuestions) ||
    !isNonNegativeInt(r.answeredCount) ||
    !isNonNegativeInt(r.correctCount) ||
    !isNonNegativeInt(r.partialCount) ||
    !isNonNegativeFiniteNumber(r.earnedPoints) ||
    !isNonNegativeFiniteNumber(r.totalPoints) ||
    !isNonNegativeFiniteNumber(r.scoreOutOf10) ||
    r.scoreOutOf10 > 10 ||
    r.earnedPoints > r.totalPoints ||
    r.answeredCount > r.totalQuestions ||
    r.correctCount + r.partialCount > r.totalQuestions
  ) {
    return null;
  }

  const items = parseGradedItems(r.items);
  if (!items || items.length !== expectedQuestions.length || r.totalQuestions !== items.length) {
    return null;
  }

  const expectedSet = new Set(expectedQuestions.map((q) => q.id));
  const seenItemIds = new Set<string>();
  for (const item of items) {
    if (!expectedSet.has(item.questionId) || seenItemIds.has(item.questionId)) {
      return null;
    }
    seenItemIds.add(item.questionId);
  }

  const attemptCount = isPositiveInt(raw.attemptCount) ? raw.attemptCount : 1;

  const result: ExamResult = {
    token,
    testTitle: r.testTitle,
    testSubject: r.testSubject,
    studentName: r.studentName,
    startedAt: r.startedAt,
    submittedAt: r.submittedAt,
    submitReason: r.submitReason,
    durationSeconds: r.durationSeconds,
    totalQuestions: r.totalQuestions,
    answeredCount: r.answeredCount,
    correctCount: r.correctCount,
    partialCount: r.partialCount,
    earnedPoints: r.earnedPoints,
    totalPoints: r.totalPoints,
    scoreOutOf10: r.scoreOutOf10,
    items,
  };

  return {
    version: 2,
    status: "submitted",
    token,
    result,
    attemptCount,
  };
}

export function loadStoredExam(
  token: TestToken,
  expectedQuestions: readonly ParsedQuestion[],
  storage: StorageLike | null = getDefaultStorage()
): StoredExamState | null {
  if (!storage) return null;
  let rawText: string | null;
  try {
    rawText = storage.getItem(getExamStorageKey(token));
  } catch {
    return null;
  }

  if (!rawText) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }

  if (!isPlainObject(parsed) || parsed.version !== 2 || parsed.token !== token) {
    return null;
  }

  if (parsed.status === "in_progress") {
    return parseDraftRecord(parsed, token, expectedQuestions);
  }

  if (parsed.status === "submitted") {
    return parseSubmittedRecord(parsed, token, expectedQuestions);
  }

  return null;
}

export function saveStoredExam(
  token: TestToken,
  record: StoredExamState,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(getExamStorageKey(token), JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredExam(
  token: TestToken,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(getExamStorageKey(token));
    return true;
  } catch {
    return false;
  }
}
