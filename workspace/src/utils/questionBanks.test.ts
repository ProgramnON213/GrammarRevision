import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { parseQuestionsText } from "./questionValidation";
import { parseTestDefinition } from "./testPackage";

function getJsonFiles(dir: string) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => ({
      fileName: file,
      filePath: path.join(dir, file),
    }));
}

describe("Question Banks Schema Validation", () => {
  const dataDir = path.resolve(__dirname, "../data");
  const exerciseDir = path.resolve(__dirname, "../../../exercise");

  const allFiles = [...getJsonFiles(dataDir), ...getJsonFiles(exerciseDir)];

  it("should have at least one question bank to validate", () => {
    expect(allFiles.length).toBeGreaterThan(0);
  });

  allFiles.forEach(({ fileName, filePath }) => {
    it(`validates schema for ${fileName}`, () => {
      const content = fs.readFileSync(filePath, "utf-8");
      const result = parseQuestionsText(fileName, content);

      if (result.issues.length > 0) {
        const issuesSummary = result.issues
          .map((issue) => `[Item ${issue.itemIndex}]: ${issue.message}`)
          .join("\n");
        throw new Error(`Validation failed for ${fileName}:\n${issuesSummary}`);
      }

      expect(result.parsed.length).toBeGreaterThan(0);
      expect(result.issues.length).toBe(0);
    });
  });
});

describe("Published Test Packages Schema Validation", () => {
  const testsDir = path.resolve(__dirname, "../../public/tests");
  const publishedTests = getJsonFiles(testsDir);

  it("should have at least one published test package to validate", () => {
    expect(publishedTests.length).toBeGreaterThan(0);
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

describe("Production Bundle Isolation (test-package utilities)", () => {
  const pureModules = [
    path.resolve(__dirname, "./questionValidation.ts"),
    path.resolve(__dirname, "./testPackage.ts"),
  ];

  pureModules.forEach((modulePath) => {
    const fileName = path.basename(modulePath);
    it(`${fileName} does not reference import.meta.glob, exercise/, or grammarBank`, () => {
      const source = fs.readFileSync(modulePath, "utf-8");
      expect(source).not.toContain("import.meta.glob");
      expect(source).not.toContain("exercise/");
      expect(source).not.toContain("grammarBank");
    });
  });
});
