import type { ParseIssue, ParsedQuestion } from "@/types/grammar";
import {
  buildQuestionId,
  groupByCategory,
  parseQuestionsText,
  parseQuestionsValue,
  validateQuestion,
} from "@/utils/questionValidation";

export {
  buildQuestionId,
  groupByCategory,
  parseQuestionsText,
  parseQuestionsValue,
  validateQuestion,
};

const bundledQuestionModules = import.meta.glob(
  ["../data/**/*.json", "../../../exercise/**/*.json"],
  {
    eager: true,
    import: "default",
  }
) as Record<string, unknown>;

export async function parseQuestionsFiles(files: File[]) {
  const texts = await Promise.all(files.map(async (f) => ({ file: f, text: await f.text() })));
  const combinedIssues: ParseIssue[] = [];
  const combinedParsed: ParsedQuestion[] = [];

  for (const t of texts) {
    const r = parseQuestionsText(t.file.name, t.text);
    combinedIssues.push(...r.issues);
    combinedParsed.push(...r.parsed);
  }

  const byId = new Map<string, ParsedQuestion>();
  for (const pq of combinedParsed) {
    if (!byId.has(pq.id)) byId.set(pq.id, pq);
  }

  return { parsed: [...byId.values()], issues: combinedIssues };
}

export function parseBundledQuestionBank() {
  const combinedIssues: ParseIssue[] = [];
  const combinedParsed: ParsedQuestion[] = [];

  for (const [path, payload] of Object.entries(bundledQuestionModules)) {
    const fileName = path.split("/").pop() ?? path;
    const result = parseQuestionsValue(fileName, payload);
    combinedIssues.push(...result.issues);
    combinedParsed.push(...result.parsed);
  }

  const byId = new Map<string, ParsedQuestion>();
  for (const item of combinedParsed) {
    if (!byId.has(item.id)) byId.set(item.id, item);
  }

  return { parsed: [...byId.values()], issues: combinedIssues };
}
