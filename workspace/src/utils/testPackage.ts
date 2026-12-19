import type { ParseIssue, ParsedQuestion } from "@/types/grammar";
import type {
  LoadedTest,
  TestLoadResult,
  TestSettings,
  TestToken,
  TestVersion,
} from "@/types/test";
import { parseQuestionsValue } from "./questionValidation";

const TOKEN_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/;
const MAX_TITLE_LENGTH = 160;
const MAX_SUBJECT_LENGTH = 80;
const MIN_TIME_LIMIT_MINUTES = 1;
const MAX_TIME_LIMIT_MINUTES = 300;

export const DEFAULT_TEST_SETTINGS: TestSettings = {
  timeLimitMinutes: null,
  shuffleQuestions: false,
  shuffleOptions: false,
  showExplanations: true,
  allowRetake: true,
  requireStudentName: false,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isValidTestToken(raw: string): boolean {
  return TOKEN_REGEX.test(raw);
}

export function extractTokenFromInput(input: string): TestToken | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (isValidTestToken(trimmed)) return trimmed;

  const match = trimmed.match(/(?:^|[#/])t\/([^/?#\s]+)\/?(?:\?[^#\s]*)?(?:#\S*)?$/);
  if (!match) return null;
  const candidate = match[1];
  return isValidTestToken(candidate) ? candidate : null;
}

export function buildTestHashPath(token: TestToken): string {
  return `/t/${encodeURIComponent(token)}`;
}

export function buildShareableTestUrl(token: TestToken, baseHref?: string): string {
  const hashRoute = `#/t/${encodeURIComponent(token)}`;
  if (!baseHref) return hashRoute;
  const cleanBase = baseHref.split("#")[0];
  return `${cleanBase}${hashRoute}`;
}

function parseSettings(
  fileName: string,
  rawSettings: unknown
): { ok: true; settings: TestSettings } | { ok: false; issue: ParseIssue } {
  if (rawSettings === undefined) {
    return { ok: true, settings: { ...DEFAULT_TEST_SETTINGS } };
  }

  if (!isPlainObject(rawSettings)) {
    return {
      ok: false,
      issue: { fileName, itemIndex: -1, message: '"settings" must be an object.' },
    };
  }

  const settings: TestSettings = { ...DEFAULT_TEST_SETTINGS };

  if (rawSettings.timeLimitMinutes !== undefined) {
    const minutes = rawSettings.timeLimitMinutes;
    if (minutes === null) {
      settings.timeLimitMinutes = null;
    } else if (
      typeof minutes === "number" &&
      Number.isInteger(minutes) &&
      minutes >= MIN_TIME_LIMIT_MINUTES &&
      minutes <= MAX_TIME_LIMIT_MINUTES
    ) {
      settings.timeLimitMinutes = minutes;
    } else {
      return {
        ok: false,
        issue: {
          fileName,
          itemIndex: -1,
          message: `"settings.timeLimitMinutes" must be null or an integer between ${MIN_TIME_LIMIT_MINUTES} and ${MAX_TIME_LIMIT_MINUTES}.`,
        },
      };
    }
  }

  const booleanKeys: Array<keyof Omit<TestSettings, "timeLimitMinutes">> = [
    "shuffleQuestions",
    "shuffleOptions",
    "showExplanations",
    "allowRetake",
    "requireStudentName",
  ];

  for (const key of booleanKeys) {
    const val = rawSettings[key];
    if (val !== undefined) {
      if (typeof val !== "boolean") {
        return {
          ok: false,
          issue: {
            fileName,
            itemIndex: -1,
            message: `"settings.${key}" must be a boolean.`,
          },
        };
      }
      settings[key] = val;
    }
  }

  return { ok: true, settings };
}

function invalidSchema(message: string, issues?: ParseIssue[]): TestLoadResult {
  return {
    ok: false,
    code: "INVALID_SCHEMA",
    message,
    ...(issues ? { issues } : {}),
  };
}

export function parseTestDefinition(
  fileName: string,
  raw: unknown,
  expectedToken?: string
): TestLoadResult {
  if (!isPlainObject(raw)) {
    return invalidSchema("Test file must be a JSON object.", [
      { fileName, itemIndex: -1, message: "Root value is not an object." },
    ]);
  }

  if (raw.version !== 1 && raw.version !== 2) {
    return invalidSchema('Unsupported or missing test "version" (expected 1 or 2).', [
      { fileName, itemIndex: -1, message: 'Missing or unsupported "version" (expected 1 or 2).' },
    ]);
  }
  const version: TestVersion = raw.version;

  if (typeof raw.token !== "string" || !isValidTestToken(raw.token)) {
    return invalidSchema('Missing or invalid "token".', [
      { fileName, itemIndex: -1, message: 'Missing or invalid "token".' },
    ]);
  }

  if (expectedToken !== undefined && raw.token !== expectedToken) {
    return invalidSchema(`Test token "${raw.token}" does not match expected token "${expectedToken}".`, [
      {
        fileName,
        itemIndex: -1,
        message: `Token mismatch: expected "${expectedToken}", got "${raw.token}".`,
      },
    ]);
  }

  if (typeof raw.title !== "string") {
    return invalidSchema('Missing or invalid "title".', [
      { fileName, itemIndex: -1, message: 'Missing or invalid "title".' },
    ]);
  }
  const title = raw.title.trim();
  if (title.length === 0 || title.length > MAX_TITLE_LENGTH) {
    return invalidSchema(`"title" must be 1 to ${MAX_TITLE_LENGTH} characters.`, [
      {
        fileName,
        itemIndex: -1,
        message: `"title" must be between 1 and ${MAX_TITLE_LENGTH} characters.`,
      },
    ]);
  }

  let subject = "";
  if (raw.subject !== undefined) {
    if (typeof raw.subject !== "string" || raw.subject.trim().length > MAX_SUBJECT_LENGTH) {
      return invalidSchema(`"subject" must be a string (<= ${MAX_SUBJECT_LENGTH} chars).`, [
        {
          fileName,
          itemIndex: -1,
          message: `"subject" must be a string (<= ${MAX_SUBJECT_LENGTH} chars).`,
        },
      ]);
    }
    subject = raw.subject.trim();
  }

  let description = "";
  if (raw.description !== undefined) {
    if (typeof raw.description !== "string") {
      return invalidSchema('"description" must be a string.', [
        { fileName, itemIndex: -1, message: '"description" must be a string.' },
      ]);
    }
    description = raw.description.trim();
  }

  let createdAt: string | null = null;
  if (raw.createdAt !== undefined) {
    if (typeof raw.createdAt !== "string" || Number.isNaN(Date.parse(raw.createdAt))) {
      return invalidSchema('"createdAt" must be a valid ISO date string.', [
        { fileName, itemIndex: -1, message: '"createdAt" must be a valid ISO date string.' },
      ]);
    }
    createdAt = raw.createdAt;
  }

  const parsedSettings = parseSettings(fileName, raw.settings);
  if ("issue" in parsedSettings) {
    return invalidSchema(parsedSettings.issue.message, [parsedSettings.issue]);
  }

  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    return invalidSchema('"questions" must be a non-empty array.', [
      { fileName, itemIndex: -1, message: '"questions" must be a non-empty array.' },
    ]);
  }

  const questionResult = parseQuestionsValue(fileName, raw.questions, [], {
    defaultSubject: subject || undefined,
  });
  if (questionResult.issues.length > 0) {
    return invalidSchema(
      `Test contains ${questionResult.issues.length} invalid question(s).`,
      questionResult.issues
    );
  }

  const seenIds = new Set<string>();
  const duplicateIssues: ParseIssue[] = [];
  const questions: ParsedQuestion[] = [];

  for (let i = 0; i < questionResult.parsed.length; i += 1) {
    const pq = questionResult.parsed[i];
    if (seenIds.has(pq.id)) {
      duplicateIssues.push({
        fileName,
        itemIndex: i,
        message: `Duplicate question ID "${pq.id}".`,
      });
      continue;
    }
    seenIds.add(pq.id);
    questions.push(pq);
  }

  if (duplicateIssues.length > 0) {
    return invalidSchema(
      `Test contains ${duplicateIssues.length} duplicate question(s).`,
      duplicateIssues
    );
  }

  const test: LoadedTest = {
    version,
    token: raw.token,
    title,
    subject,
    description,
    createdAt,
    settings: parsedSettings.settings,
    questions,
  };

  return { ok: true, test };
}

export async function loadTestByToken(
  token: string,
  fetchImpl: typeof fetch = fetch
): Promise<TestLoadResult> {
  if (!isValidTestToken(token)) {
    return {
      ok: false,
      code: "INVALID_TOKEN",
      message: "Invalid test link or code.",
    };
  }

  let response: Response;
  try {
    response = await fetchImpl(`./tests/${encodeURIComponent(token)}.json`, {
      cache: "no-cache",
    });
  } catch {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: "Unable to load test. Check your internet connection and try again.",
    };
  }

  if (response.status === 404) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Test not found. Please double-check the link with your teacher.",
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: `Unable to load test (HTTP ${response.status}).`,
    };
  }

  const contentType = response.headers?.get?.("content-type")?.toLowerCase() ?? "";
  if (contentType.includes("text/html")) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Test not found. Please double-check the link with your teacher.",
    };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return invalidSchema("Test file is not valid JSON.", [
      { fileName: `${token}.json`, itemIndex: -1, message: "Malformed JSON response." },
    ]);
  }

  return parseTestDefinition(`${token}.json`, payload, token);
}
