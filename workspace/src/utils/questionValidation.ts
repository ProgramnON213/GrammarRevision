import type {
  McqQuestion,
  MultiSelectQuestion,
  ParseIssue,
  ParsedQuestion,
  Question,
  QuestionId,
  QuestionType,
  TrueFalseQuestion,
  TrueFalseStatement,
} from "@/types/grammar";

export const DEFAULT_QUESTION_POINTS = 1;
const MIN_QUESTION_POINTS = 0.0001;
const MAX_QUESTION_POINTS = 100;
const MAX_SUBJECT_LENGTH = 80;
const MAX_STATEMENT_ID_LENGTH = 16;
const MAX_STATEMENTS = 26;

const SUBJECT_FOLDER_MAP: Record<string, string> = {
  english: "Tiếng Anh",
  math: "Toán",
  physics: "Vật lý",
  chemistry: "Hóa học",
  biology: "Sinh học",
  informatics: "Tin học",
  cs: "Tin học",
  literature: "Ngữ văn",
  history: "Lịch sử",
  geography: "Địa lý",
};

export type ParseQuestionsOptions = {
  defaultSubject?: string;
};

export type NormalizeQuestionResult =
  | { ok: true; question: Question }
  | { ok: false; error: string };

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function getQuestionTypeLabel(
  type: QuestionType,
  variant: "full" | "short" = "full"
): string {
  switch (type) {
    case "mcq":
      return "Trắc nghiệm";
    case "multi_select":
      return variant === "short" ? "Chọn nhiều" : "Chọn nhiều đáp án";
    case "true_false":
      return "Đúng / Sai";
  }
}

function normalizeText(s: string): string {
  return s.trim().replace(/\s+/g, " ").toLowerCase();
}

function safePreview(value: unknown): string {
  try {
    const text = JSON.stringify(value);
    if (!text) return String(value);
    return text.length > 240 ? `${text.slice(0, 240)}...` : text;
  } catch {
    return String(value);
  }
}

function fnv1aBase36(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function getQuestionPoints(q: Question): number {
  return q.points ?? DEFAULT_QUESTION_POINTS;
}

export function inferSubjectFromPath(relativePath: string): string | undefined {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const parts = normalized.split("/").filter((part) => part.length > 0);
  if (parts.length < 2) return undefined;

  const folder = parts[0].trim();
  if (!folder) return undefined;

  const mapped = SUBJECT_FOLDER_MAP[folder.toLowerCase()];
  if (mapped) return mapped;

  return folder
    .split(/[-_\s]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function buildQuestionId(q: Question): QuestionId {
  const baseKey = `${normalizeText(q.category)}|${normalizeText(q.subcategory)}|${normalizeText(q.question)}`;
  let key: string;
  if (q.type === "mcq") {
    key = baseKey;
  } else if (q.type === "multi_select") {
    const optsKey = [...q.options].map(normalizeText).sort().join("|");
    key = `multi_select|${baseKey}|opts:${optsKey}`;
  } else {
    const stmtsKey = q.statements.map((stmt) => normalizeText(stmt.text)).join("|");
    key = `true_false|${baseKey}|stmts:${stmtsKey}`;
  }
  return `q_${fnv1aBase36(key)}`;
}

function validateUniqueOptions(rawOptions: unknown): { ok: true; options: string[] } | { ok: false; error: string } {
  if (!Array.isArray(rawOptions)) {
    return { ok: false, error: 'Missing or invalid "options" array.' };
  }
  if (rawOptions.length < 2) {
    return { ok: false, error: '"options" must contain at least 2 choices.' };
  }
  if (!rawOptions.every(isNonEmptyString)) {
    return { ok: false, error: 'Every value in "options" must be a non-empty string.' };
  }
  const options = rawOptions as string[];
  if (new Set(options).size !== options.length) {
    return { ok: false, error: '"options" must not contain duplicate values.' };
  }
  return { ok: true, options: [...options] };
}

export function normalizeQuestion(
  raw: unknown,
  options?: ParseQuestionsOptions
): NormalizeQuestionResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Item is not an object." };
  }

  let type: QuestionType = "mcq";
  if (raw.type !== undefined) {
    if (raw.type !== "mcq" && raw.type !== "multi_select" && raw.type !== "true_false") {
      return {
        ok: false,
        error: 'Invalid "type" (expected "mcq", "multi_select", or "true_false").',
      };
    }
    type = raw.type;
  }

  let subject: string | undefined;
  if (raw.subject !== undefined) {
    if (!isNonEmptyString(raw.subject) || raw.subject.trim().length > MAX_SUBJECT_LENGTH) {
      return {
        ok: false,
        error: `"subject" must be a non-empty string (<= ${MAX_SUBJECT_LENGTH} chars).`,
      };
    }
    subject = raw.subject.trim();
  } else if (options?.defaultSubject && options.defaultSubject.trim().length > 0) {
    subject = options.defaultSubject.trim();
  }

  if (!isNonEmptyString(raw.category)) {
    return { ok: false, error: 'Missing or invalid "category".' };
  }
  if (!isNonEmptyString(raw.subcategory)) {
    return { ok: false, error: 'Missing or invalid "subcategory".' };
  }
  if (!isNonEmptyString(raw.question)) {
    return { ok: false, error: 'Missing or invalid "question".' };
  }
  if (!isNonEmptyString(raw.explanation)) {
    return { ok: false, error: 'Missing or invalid "explanation".' };
  }

  let points: number | undefined;
  if (raw.points !== undefined) {
    if (
      typeof raw.points !== "number" ||
      !Number.isFinite(raw.points) ||
      raw.points < MIN_QUESTION_POINTS ||
      raw.points > MAX_QUESTION_POINTS
    ) {
      return {
        ok: false,
        error: `"points" must be a finite number >= ${MIN_QUESTION_POINTS} and <= ${MAX_QUESTION_POINTS}.`,
      };
    }
    points = raw.points;
  }

  const base = {
    ...(subject !== undefined ? { subject } : {}),
    category: raw.category,
    subcategory: raw.subcategory,
    question: raw.question,
    explanation: raw.explanation,
    ...(points !== undefined ? { points } : {}),
  };

  if (type === "mcq") {
    const optsResult = validateUniqueOptions(raw.options);
    if (!optsResult.ok) return optsResult;
    if (!isNonEmptyString(raw.correctAnswer)) {
      return { ok: false, error: 'Missing or invalid "correctAnswer".' };
    }
    if (!optsResult.options.includes(raw.correctAnswer)) {
      return { ok: false, error: '"correctAnswer" must match one of the "options".' };
    }
    const q: McqQuestion = {
      type: "mcq",
      ...base,
      options: optsResult.options,
      correctAnswer: raw.correctAnswer,
    };
    return { ok: true, question: q };
  }

  if (type === "multi_select") {
    const optsResult = validateUniqueOptions(raw.options);
    if (!optsResult.ok) return optsResult;
    if (!Array.isArray(raw.correctAnswers) || raw.correctAnswers.length === 0) {
      return { ok: false, error: 'Missing or empty "correctAnswers" array.' };
    }
    if (!raw.correctAnswers.every(isNonEmptyString)) {
      return { ok: false, error: 'Every value in "correctAnswers" must be a non-empty string.' };
    }
    const correctAnswers = raw.correctAnswers as string[];
    if (new Set(correctAnswers).size !== correctAnswers.length) {
      return { ok: false, error: '"correctAnswers" must not contain duplicate values.' };
    }
    for (const ans of correctAnswers) {
      if (!optsResult.options.includes(ans)) {
        return { ok: false, error: 'Every value in "correctAnswers" must match one of the "options".' };
      }
    }
    const q: MultiSelectQuestion = {
      type: "multi_select",
      ...base,
      options: optsResult.options,
      correctAnswers: [...correctAnswers],
    };
    return { ok: true, question: q };
  }

  // type === "true_false"
  if (
    !Array.isArray(raw.statements) ||
    raw.statements.length === 0 ||
    raw.statements.length > MAX_STATEMENTS
  ) {
    return {
      ok: false,
      error: `"statements" must be a non-empty array (1..${MAX_STATEMENTS} items).`,
    };
  }

  const statements: TrueFalseStatement[] = [];
  const seenStatementIds = new Set<string>();

  for (let i = 0; i < raw.statements.length; i += 1) {
    const item = raw.statements[i];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Statement at index ${i} must be an object.` };
    }

    let id: string;
    if (item.id === undefined) {
      id = String.fromCharCode(97 + i);
    } else if (isNonEmptyString(item.id) && item.id.trim().length <= MAX_STATEMENT_ID_LENGTH) {
      id = item.id.trim();
    } else {
      return {
        ok: false,
        error: `Statement at index ${i} has invalid "id" (non-empty string <= ${MAX_STATEMENT_ID_LENGTH} chars).`,
      };
    }

    if (seenStatementIds.has(id)) {
      return { ok: false, error: `Duplicate statement id "${id}".` };
    }
    seenStatementIds.add(id);

    if (!isNonEmptyString(item.text)) {
      return { ok: false, error: `Statement "${id}" is missing a non-empty "text".` };
    }

    if (typeof item.correct !== "boolean") {
      return { ok: false, error: `Statement "${id}" must have a boolean "correct" value.` };
    }

    let statementExplanation: string | undefined;
    if (item.explanation !== undefined) {
      if (typeof item.explanation !== "string") {
        return { ok: false, error: `Statement "${id}" has non-string "explanation".` };
      }
      const trimmedExpl = item.explanation.trim();
      if (trimmedExpl.length > 0) {
        statementExplanation = trimmedExpl;
      }
    }

    statements.push({
      id,
      text: item.text,
      correct: item.correct,
      ...(statementExplanation !== undefined ? { explanation: statementExplanation } : {}),
    });
  }

  const q: TrueFalseQuestion = {
    type: "true_false",
    ...base,
    statements,
  };
  return { ok: true, question: q };
}

export function parseQuestionsText(
  fileName: string,
  text: string,
  options?: ParseQuestionsOptions
): { parsed: ParsedQuestion[]; issues: ParseIssue[] } {
  let payload: unknown;

  try {
    payload = JSON.parse(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown JSON parse error.";
    return {
      parsed: [],
      issues: [{ fileName, itemIndex: -1, message: `File is not valid JSON. ${message}`.trim() }],
    };
  }

  return parseQuestionsValue(fileName, payload, [], options);
}

export function parseQuestionsValue(
  fileName: string,
  payload: unknown,
  initialIssues: ParseIssue[] = [],
  options?: ParseQuestionsOptions
): { parsed: ParsedQuestion[]; issues: ParseIssue[] } {
  const issues: ParseIssue[] = [...initialIssues];
  const items: unknown[] = Array.isArray(payload) ? payload : [payload];
  const parsed: ParsedQuestion[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const result = normalizeQuestion(item, options);
    if (!result.ok) {
      issues.push({
        fileName,
        itemIndex: i,
        message: result.error,
        rawPreview: safePreview(item),
      });
      continue;
    }
    parsed.push({ id: buildQuestionId(result.question), question: result.question });
  }

  return { parsed, issues };
}
