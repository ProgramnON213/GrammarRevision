import type { ParseIssue, ParsedQuestion, Question } from "@/types/grammar";

export type TestToken = string;

export type TestVersion = 1 | 2;

export type TestSettings = {
  timeLimitMinutes: number | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showExplanations: boolean;
  allowRetake: boolean;
  requireStudentName: boolean;
};

export type TestDefinition = {
  version: TestVersion;
  token: TestToken;
  title: string;
  subject?: string;
  description?: string;
  createdAt?: string;
  settings?: Partial<TestSettings>;
  questions: Question[];
};

export type LoadedTest = {
  version: TestVersion;
  token: TestToken;
  title: string;
  subject: string;
  description: string;
  createdAt: string | null;
  settings: TestSettings;
  questions: ParsedQuestion[];
};

export type TestLoadErrorCode =
  | "INVALID_TOKEN"
  | "NOT_FOUND"
  | "NETWORK_ERROR"
  | "INVALID_SCHEMA";

export type TestLoadResult =
  | { ok: true; test: LoadedTest }
  | { ok: false; code: TestLoadErrorCode; message: string; issues?: ParseIssue[] };
