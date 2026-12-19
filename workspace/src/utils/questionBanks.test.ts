import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { inferSubjectFromPath, parseQuestionsText } from "./questionValidation";
import { parseTestDefinition } from "./testPackage";

type DiscoveredJsonFile = {
  fileName: string;
  relativePath: string;
  filePath: string;
};

function getJsonFilesRecursive(rootDir: string, currentDir = rootDir): DiscoveredJsonFile[] {
  if (!fs.existsSync(currentDir)) return [];
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const results: DiscoveredJsonFile[] = [];

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getJsonFilesRecursive(rootDir, fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, "/");
      results.push({
        fileName: entry.name,
        relativePath,
        filePath: fullPath,
      });
    }
  }

  return results.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

describe("Question Banks Schema Validation", () => {
  const exerciseDir = path.resolve(__dirname, "../../../exercise");
  const allFiles = getJsonFilesRecursive(exerciseDir);

  it("should have multi-subject question banks to validate", () => {
    expect(allFiles.length).toBeGreaterThanOrEqual(16);
    expect(allFiles.some((f) => f.relativePath.startsWith("english/"))).toBe(true);
    expect(allFiles.some((f) => f.relativePath.startsWith("math/"))).toBe(true);
    expect(allFiles.some((f) => f.relativePath.startsWith("chemistry/"))).toBe(true);
  });

  allFiles.forEach(({ relativePath, filePath }) => {
    it(`validates schema for ${relativePath}`, () => {
      const content = fs.readFileSync(filePath, "utf-8");
      const defaultSubject = inferSubjectFromPath(relativePath);
      const result = parseQuestionsText(relativePath, content, { defaultSubject });

      if (result.issues.length > 0) {
        const issuesSummary = result.issues
          .map((issue) => `[Item ${issue.itemIndex}]: ${issue.message}`)
          .join("\n");
        throw new Error(`Validation failed for ${relativePath}:\n${issuesSummary}`);
      }

      expect(result.parsed.length).toBeGreaterThan(0);
      expect(result.issues.length).toBe(0);
    });
  });
});

describe("Published Test Packages Schema Validation", () => {
  const testsDir = path.resolve(__dirname, "../../public/tests");
  const publishedTests = getJsonFilesRecursive(testsDir).filter(
    (file) => !file.relativePath.includes("/")
  );

  it("should validate both V1 and V2 published sample test packages", () => {
    expect(publishedTests.length).toBeGreaterThanOrEqual(2);
    expect(publishedTests.some((f) => f.fileName === "sample-past-simple.json")).toBe(true);
    expect(publishedTests.some((f) => f.fileName === "sample-multi-subject.json")).toBe(true);
  });

  publishedTests.forEach(({ fileName, filePath }) => {
    it(`validates TestDefinition schema and filename token for ${fileName}`, () => {
      const expectedToken = path.basename(fileName, ".json");
      const content = fs.readFileSync(filePath, "utf-8");
      const raw: unknown = JSON.parse(content);
      const result = parseTestDefinition(fileName, raw, expectedToken);

      if ("code" in result) {
        const issuesSummary = (result.issues ?? [])
          .map((issue) => `[Item ${issue.itemIndex}]: ${issue.message}`)
          .join("\n");
        throw new Error(
          `Validation failed for ${fileName}: ${result.message}${issuesSummary ? `\n${issuesSummary}` : ""}`
        );
      }

      expect(result.ok).toBe(true);
      expect(result.test.token).toBe(expectedToken);
      expect(result.test.questions.length).toBeGreaterThan(0);
    });
  });
});

describe("Production Bundle Isolation", () => {
  const productionModules = [
    path.resolve(__dirname, "./questionValidation.ts"),
    path.resolve(__dirname, "./testPackage.ts"),
    path.resolve(__dirname, "./examSession.ts"),
    path.resolve(__dirname, "./examStorage.ts"),
    path.resolve(__dirname, "./richContent.ts"),
    path.resolve(__dirname, "./mermaidRenderer.ts"),
    path.resolve(__dirname, "../stores/useExamStore.ts"),
  ];

  productionModules.forEach((modulePath) => {
    const fileName = path.basename(modulePath);
    it(`${fileName} does not reference import.meta.glob or exercise/`, () => {
      const source = fs.readFileSync(modulePath, "utf-8");
      expect(source).not.toContain("import.meta.glob");
      expect(source).not.toContain("exercise/");
    });
  });
});
