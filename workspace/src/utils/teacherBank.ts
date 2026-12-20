import type { ParseIssue, ParsedQuestion } from "@/types/grammar";
import { inferSubjectFromPath, parseQuestionsValue } from "@/utils/questionValidation";

export type TeacherBankData = {
  questions: ParsedQuestion[];
  issues: ParseIssue[];
  sources: string[];
};

const exerciseModules = import.meta.glob<unknown>("../../../exercise/**/*.json", {
  eager: true,
  import: "default",
});

function extractSourceLabel(modulePath: string): string {
  const normalized = modulePath.replace(/\\/g, "/");
  const marker = "/exercise/";
  const idx = normalized.indexOf(marker);
  if (idx >= 0) {
    return normalized.slice(idx + marker.length);
  }
  const parts = normalized.split("/");
  return parts[parts.length - 1] ?? modulePath;
}

export function buildTeacherBankFromEntries(
  rawEntries: ReadonlyArray<readonly [string, unknown]>
): TeacherBankData {
  const entries = [...rawEntries].sort(([a], [b]) => a.localeCompare(b));
  const seenIds = new Set<string>();
  const questions: ParsedQuestion[] = [];
  const issues: ParseIssue[] = [];
  const sources: string[] = [];

  for (const [modulePath, payload] of entries) {
    const label = extractSourceLabel(modulePath);
    sources.push(label);
    const defaultSubject = inferSubjectFromPath(label);
    const parsed = parseQuestionsValue(label, payload, [], { defaultSubject });
    issues.push(...parsed.issues);

    for (let i = 0; i < parsed.parsed.length; i += 1) {
      const item = parsed.parsed[i];
      if (seenIds.has(item.id)) {
        issues.push({
          fileName: label,
          itemIndex: i,
          message: `Duplicate question ID "${item.id}" skipped.`,
        });
        continue;
      }
      seenIds.add(item.id);
      questions.push(item);
    }
  }

  return { questions, issues, sources };
}

export function loadTeacherQuestionBank(): TeacherBankData {
  return buildTeacherBankFromEntries(Object.entries(exerciseModules));
}
