import type { ParseIssue, ParsedQuestion, QuestionId, QuestionType } from "@/types/grammar";
import type { LoadedTest, TestDefinition, TestSettings, TestToken } from "@/types/test";
import { roundPoints, shuffleWithRng } from "@/utils/examSession";
import { getQuestionPoints } from "@/utils/questionValidation";
import { parseTestDefinition } from "@/utils/testPackage";

const TOKEN_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const MAX_SLUG_PREFIX_LENGTH = 32;
const SUFFIX_LENGTH = 8;
const RANDOM_ONLY_TOKEN_LENGTH = 12;

export type TeacherDraftInput = {
  token: string;
  title: string;
  subject?: string;
  description?: string;
  createdAt?: string;
  settings: TestSettings;
  questions: readonly ParsedQuestion[];
};

export type BuildTestDefinitionResult =
  | { ok: true; definition: TestDefinition; loaded: LoadedTest }
  | { ok: false; message: string; issues?: ParseIssue[] };

export type SelectedQuestionsSummary = {
  totalQuestions: number;
  totalPoints: number;
  byType: Record<QuestionType, number>;
  subjects: string[];
};

function defaultRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  for (let i = 0; i < length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function randomAlphanumeric(
  length: number,
  randomBytes: (length: number) => Uint8Array
): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    const byte = bytes[i] ?? 0;
    out += TOKEN_ALPHABET[byte % TOKEN_ALPHABET.length];
  }
  return out;
}

function slugifyPrefix(raw: string): string {
  return raw
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_PREFIX_LENGTH)
    .replace(/-+$/g, "");
}

export function generateTestToken(
  prefix?: string,
  randomBytes: (length: number) => Uint8Array = defaultRandomBytes
): TestToken {
  const slug = prefix ? slugifyPrefix(prefix) : "";
  if (!slug) {
    return randomAlphanumeric(RANDOM_ONLY_TOKEN_LENGTH, randomBytes);
  }
  return `${slug}-${randomAlphanumeric(SUFFIX_LENGTH, randomBytes)}`;
}

export function pickRandomQuestions(
  pool: readonly ParsedQuestion[],
  count: number,
  excludeIds?: ReadonlySet<QuestionId>,
  rng: () => number = Math.random
): ParsedQuestion[] {
  const targetCount = Math.max(0, Math.floor(count));
  if (targetCount === 0) return [];

  const seen = new Set<QuestionId>(excludeIds);
  const candidates: ParsedQuestion[] = [];
  for (const item of pool) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    candidates.push(item);
  }

  return shuffleWithRng(candidates, rng).slice(0, targetCount);
}

export function summarizeSelectedQuestions(
  questions: readonly ParsedQuestion[]
): SelectedQuestionsSummary {
  const byType: Record<QuestionType, number> = {
    mcq: 0,
    multi_select: 0,
    true_false: 0,
  };
  const subjectSet = new Set<string>();
  let pointSum = 0;

  for (const item of questions) {
    byType[item.question.type] += 1;
    pointSum += getQuestionPoints(item.question);
    const subj = item.question.subject?.trim();
    if (subj) subjectSet.add(subj);
  }

  return {
    totalQuestions: questions.length,
    totalPoints: roundPoints(pointSum),
    byType,
    subjects: Array.from(subjectSet).sort((a, b) => a.localeCompare(b, "vi")),
  };
}

export function buildValidatedTestDefinition(
  input: TeacherDraftInput
): BuildTestDefinitionResult {
  const token = input.token.trim();
  const title = input.title.trim();
  const subject = input.subject?.trim() ?? "";
  const description = input.description?.trim() ?? "";

  const definition: TestDefinition = {
    version: 2,
    token,
    title,
    ...(subject ? { subject } : {}),
    ...(description ? { description } : {}),
    createdAt: input.createdAt ?? new Date().toISOString(),
    settings: { ...input.settings },
    questions: input.questions.map((item) => item.question),
  };

  const parsed = parseTestDefinition(
    `${token || "draft"}.json`,
    definition,
    token || undefined
  );

  if (!("test" in parsed)) {
    return {
      ok: false,
      message: parsed.message,
      ...(parsed.issues ? { issues: parsed.issues } : {}),
    };
  }

  return {
    ok: true,
    definition,
    loaded: parsed.test,
  };
}

export function serializeTestDefinition(definition: TestDefinition): string {
  return `${JSON.stringify(definition, null, 2)}\n`;
}
