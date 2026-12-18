import type { QuestionId } from "@/types/grammar";
import type { TestToken } from "@/types/test";
import type { ExamResult } from "@/utils/examSession";

const EXAM_STORAGE_PREFIX = "azota-exam-v1:";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type ExamDraftRecord = {
  version: 1;
  status: "in_progress";
  token: TestToken;
  studentName: string;
  questionOrder: QuestionId[];
  optionOrders: Record<QuestionId, string[]>;
  answers: Record<QuestionId, string>;
  flaggedIds: QuestionId[];
  currentIndex: number;
  startedAt: string;
  endsAt: string | null;
  attemptCount: number;
};

export type ExamSubmittedRecord = {
  version: 1;
  status: "submitted";
  token: TestToken;
  result: ExamResult;
  attemptCount: number;
};

export type StoredExamState = ExamDraftRecord | ExamSubmittedRecord;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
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

function parseDraftRecord(
  raw: Record<string, unknown>,
  token: TestToken,
  expectedQuestionIds: readonly QuestionId[]
): ExamDraftRecord | null {
  if (!Array.isArray(raw.questionOrder)) return null;
  if (raw.questionOrder.length !== expectedQuestionIds.length) return null;

  const expectedSet = new Set(expectedQuestionIds);
  const seenOrder = new Set<string>();
  const questionOrder: QuestionId[] = [];
  for (const id of raw.questionOrder) {
    if (typeof id !== "string" || !expectedSet.has(id) || seenOrder.has(id)) {
      return null;
    }
    seenOrder.add(id);
    questionOrder.push(id);
  }

  if (!isPlainObject(raw.optionOrders)) return null;
  const optionOrders: Record<QuestionId, string[]> = {};
  for (const id of questionOrder) {
    const opts = raw.optionOrders[id];
    if (!Array.isArray(opts) || opts.length < 2 || !opts.every((o) => typeof o === "string")) {
      return null;
    }
    optionOrders[id] = opts;
  }

  if (!isPlainObject(raw.answers)) return null;
  const answers: Record<QuestionId, string> = {};
  for (const [key, val] of Object.entries(raw.answers)) {
    if (expectedSet.has(key) && typeof val === "string") {
      answers[key] = val;
    }
  }

  if (!Array.isArray(raw.flaggedIds)) return null;
  const flaggedIds = raw.flaggedIds.filter(
    (id): id is string => typeof id === "string" && expectedSet.has(id)
  );

  if (!isValidIsoDate(raw.startedAt)) return null;
  const endsAt = raw.endsAt === null ? null : isValidIsoDate(raw.endsAt) ? raw.endsAt : undefined;
  if (endsAt === undefined) return null;

  const rawIndex = typeof raw.currentIndex === "number" && Number.isInteger(raw.currentIndex)
    ? raw.currentIndex
    : 0;
  const currentIndex = Math.min(Math.max(0, rawIndex), Math.max(0, questionOrder.length - 1));
  const studentName = typeof raw.studentName === "string" ? raw.studentName : "";
  const attemptCount = isPositiveInt(raw.attemptCount) ? raw.attemptCount : 1;

  return {
    version: 1,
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

function parseSubmittedRecord(
  raw: Record<string, unknown>,
  token: TestToken
): ExamSubmittedRecord | null {
  if (!isPlainObject(raw.result)) return null;
  const r = raw.result;
  if (
    r.token !== token ||
    typeof r.testTitle !== "string" ||
    typeof r.studentName !== "string" ||
    !isValidIsoDate(r.startedAt) ||
    !isValidIsoDate(r.submittedAt) ||
    (r.submitReason !== "manual" && r.submitReason !== "timeout") ||
    typeof r.durationSeconds !== "number" ||
    typeof r.totalQuestions !== "number" ||
    typeof r.answeredCount !== "number" ||
    typeof r.correctCount !== "number" ||
    typeof r.scoreOutOf10 !== "number" ||
    !Array.isArray(r.items)
  ) {
    return null;
  }

  const attemptCount = isPositiveInt(raw.attemptCount) ? raw.attemptCount : 1;

  return {
    version: 1,
    status: "submitted",
    token,
    result: r as unknown as ExamResult,
    attemptCount,
  };
}

export function loadStoredExam(
  token: TestToken,
  expectedQuestionIds: readonly QuestionId[],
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

  if (!isPlainObject(parsed) || parsed.version !== 1 || parsed.token !== token) {
    return null;
  }

  if (parsed.status === "in_progress") {
    return parseDraftRecord(parsed, token, expectedQuestionIds);
  }

  if (parsed.status === "submitted") {
    return parseSubmittedRecord(parsed, token);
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
