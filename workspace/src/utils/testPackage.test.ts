import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_TEST_SETTINGS,
  buildShareableTestUrl,
  buildTestHashPath,
  extractTokenFromInput,
  isValidTestToken,
  loadTestByToken,
  parseTestDefinition,
} from "@/utils/testPackage";

const validQuestion = {
  category: "Tenses",
  subcategory: "Past Simple",
  question: "We _____ (play) soccer at the park yesterday.",
  options: ["play", "played", "playing", "plays"],
  correctAnswer: "played",
  explanation: "For regular verbs in the Past Simple, we add '-ed' to the end of the base verb.",
};

const validQuestion2 = {
  category: "Tenses",
  subcategory: "Past Simple",
  question: "She _____ (go) to the mall last weekend.",
  options: ["goes", "goed", "went", "gone"],
  correctAnswer: "went",
  explanation: "'Go' is an irregular verb whose Past Simple form is 'went'.",
};

describe("isValidTestToken", () => {
  it("accepts 4 to 64 URL-safe characters starting with alphanumeric", () => {
    expect(isValidTestToken("ab12")).toBe(true);
    expect(isValidTestToken("sample-past-simple")).toBe(true);
    expect(isValidTestToken("Grade8_Unit2-7f3a9c")).toBe(true);
    expect(isValidTestToken(`a${"b".repeat(63)}`)).toBe(true);
  });

  it("rejects tokens that are too short, too long, or start with punctuation", () => {
    expect(isValidTestToken("")).toBe(false);
    expect(isValidTestToken("abc")).toBe(false);
    expect(isValidTestToken(`a${"b".repeat(64)}`)).toBe(false);
    expect(isValidTestToken("-abc1")).toBe(false);
    expect(isValidTestToken("_abc1")).toBe(false);
  });

  it("rejects path traversal, whitespace, query/hash chars, and non-ASCII", () => {
    expect(isValidTestToken("../secret")).toBe(false);
    expect(isValidTestToken("folder/test1")).toBe(false);
    expect(isValidTestToken("folder\\test1")).toBe(false);
    expect(isValidTestToken("test 1234")).toBe(false);
    expect(isValidTestToken("test1234?a=1")).toBe(false);
    expect(isValidTestToken("test1234#top")).toBe(false);
    expect(isValidTestToken("kiểm-tra-1")).toBe(false);
  });
});

describe("extractTokenFromInput", () => {
  it("extracts a trimmed raw token", () => {
    expect(extractTokenFromInput("  grade8-tenses-7f3a9c  ")).toBe("grade8-tenses-7f3a9c");
  });

  it("extracts a token from hash routes and paths", () => {
    expect(extractTokenFromInput("#/t/sample-past-simple")).toBe("sample-past-simple");
    expect(extractTokenFromInput("/t/sample-past-simple/")).toBe("sample-past-simple");
  });

  it("extracts a token from a full GitHub Pages URL", () => {
    expect(
      extractTokenFromInput("https://teacher.github.io/GrammarRevision/#/t/grade8-unit1_a2")
    ).toBe("grade8-unit1_a2");
    expect(
      extractTokenFromInput("https://teacher.github.io/GrammarRevision/#/t/grade8-unit1_a2/?ref=zalo")
    ).toBe("grade8-unit1_a2");
  });

  it("returns null for invalid inputs or path traversal attempts", () => {
    expect(extractTokenFromInput("")).toBeNull();
    expect(extractTokenFromInput("   ")).toBeNull();
    expect(extractTokenFromInput("ab")).toBeNull();
    expect(extractTokenFromInput("https://teacher.github.io/GrammarRevision/#/t/../secret")).toBeNull();
    expect(extractTokenFromInput("https://teacher.github.io/GrammarRevision/#/other/abc123")).toBeNull();
  });
});

describe("URL builders", () => {
  it("builds a hash router path", () => {
    expect(buildTestHashPath("sample-past-simple")).toBe("/t/sample-past-simple");
  });

  it("builds a shareable test URL with or without baseHref", () => {
    expect(buildShareableTestUrl("sample-past-simple")).toBe("#/t/sample-past-simple");
    expect(buildShareableTestUrl("sample-past-simple", "https://user.github.io/repo/")).toBe(
      "https://user.github.io/repo/#/t/sample-past-simple"
    );
    expect(
      buildShareableTestUrl("sample-past-simple", "https://user.github.io/repo/#/teacher")
    ).toBe("https://user.github.io/repo/#/t/sample-past-simple");
  });
});

describe("parseTestDefinition", () => {
  it("parses a minimal valid test and applies default settings", () => {
    const result = parseTestDefinition("sample-01.json", {
      version: 1,
      token: "sample-01",
      title: "Past Simple Quick Check",
      questions: [validQuestion],
    });

    expect(result.ok).toBe(true);
    if (!("test" in result)) return;

    expect(result.test.version).toBe(1);
    expect(result.test.token).toBe("sample-01");
    expect(result.test.title).toBe("Past Simple Quick Check");
    expect(result.test.subject).toBe("");
    expect(result.test.description).toBe("");
    expect(result.test.createdAt).toBeNull();
    expect(result.test.settings).toEqual(DEFAULT_TEST_SETTINGS);
    expect(result.test.questions).toHaveLength(1);
    expect(result.test.questions[0].id).toMatch(/^q_/);
  });

  it("parses a full test with custom settings and metadata", () => {
    const result = parseTestDefinition(
      "midterm-8a.json",
      {
        version: 1,
        token: "midterm-8a",
        title: "Midterm Grammar Test",
        description: "Units 1 to 3",
        createdAt: "2026-12-18T10:00:00.000Z",
        settings: {
          timeLimitMinutes: 20,
          shuffleQuestions: true,
          shuffleOptions: true,
          showExplanations: false,
          allowRetake: false,
          requireStudentName: true,
        },
        questions: [validQuestion, validQuestion2],
      },
      "midterm-8a"
    );

    expect(result.ok).toBe(true);
    if (!("test" in result)) return;

    expect(result.test.description).toBe("Units 1 to 3");
    expect(result.test.createdAt).toBe("2026-12-18T10:00:00.000Z");
    expect(result.test.settings).toEqual({
      timeLimitMinutes: 20,
      shuffleQuestions: true,
      shuffleOptions: true,
      showExplanations: false,
      allowRetake: false,
      requireStudentName: true,
    });
    expect(result.test.questions).toHaveLength(2);
  });

  it("rejects non-object payloads and unsupported versions", () => {
    const nullResult = parseTestDefinition("bad.json", null);
    expect(nullResult.ok).toBe(false);
    if ("code" in nullResult) expect(nullResult.code).toBe("INVALID_SCHEMA");

    const badVersion = parseTestDefinition("bad.json", {
      version: 3,
      token: "sample-01",
      title: "Test",
      questions: [validQuestion],
    });
    expect(badVersion.ok).toBe(false);
    if ("code" in badVersion) expect(badVersion.code).toBe("INVALID_SCHEMA");
  });

  it("parses V2 tests with subject and mixed mcq, multi_select, and true_false questions", () => {
    const result = parseTestDefinition("math-v2.json", {
      version: 2,
      token: "math-v2",
      title: "Kiểm tra Toán 12",
      subject: "  Toán  ",
      questions: [
        validQuestion,
        {
          type: "multi_select",
          category: "Số học",
          subcategory: "Số nguyên tố",
          question: "Chọn các số nguyên tố:",
          options: ["2", "3", "4", "5"],
          correctAnswers: ["2", "3", "5"],
          explanation: "2, 3, 5 là số nguyên tố.",
          points: 0.5,
        },
        {
          type: "true_false",
          category: "Hàm số",
          subcategory: "Đơn điệu",
          question: "Cho $y = x^2$. Xét đúng sai:",
          statements: [
            { text: "$y' = 2x$", correct: true },
            { text: "Hàm số lẻ", correct: false },
          ],
          explanation: "Hàm số chẵn.",
          points: 1,
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (!("test" in result)) return;

    expect(result.test.version).toBe(2);
    expect(result.test.subject).toBe("Toán");
    expect(result.test.questions).toHaveLength(3);
    expect(result.test.questions[0].question.type).toBe("mcq");
    expect(result.test.questions[0].question.subject).toBe("Toán");
    expect(result.test.questions[1].question.type).toBe("multi_select");
    expect(result.test.questions[2].question.type).toBe("true_false");
    if (result.test.questions[2].question.type === "true_false") {
      expect(result.test.questions[2].question.statements.map((s) => s.id)).toEqual(["a", "b"]);
    }
  });

  it("rejects invalid subject values", () => {
    const badType = parseTestDefinition("a.json", {
      version: 2,
      token: "sample-01",
      title: "Valid",
      subject: 123,
      questions: [validQuestion],
    });
    expect(badType.ok).toBe(false);

    const tooLong = parseTestDefinition("a.json", {
      version: 2,
      token: "sample-01",
      title: "Valid",
      subject: "S".repeat(81),
      questions: [validQuestion],
    });
    expect(tooLong.ok).toBe(false);
  });

  it("rejects invalid token or token mismatch against expectedToken", () => {
    const badToken = parseTestDefinition("bad.json", {
      version: 1,
      token: "../evil",
      title: "Test",
      questions: [validQuestion],
    });
    expect(badToken.ok).toBe(false);

    const mismatch = parseTestDefinition(
      "expected-01.json",
      {
        version: 1,
        token: "different-02",
        title: "Test",
        questions: [validQuestion],
      },
      "expected-01"
    );
    expect(mismatch.ok).toBe(false);
    if ("code" in mismatch) {
      expect(mismatch.code).toBe("INVALID_SCHEMA");
      expect(mismatch.message).toMatch(/token/i);
    }
  });

  it("rejects empty or overly long titles and invalid optional metadata", () => {
    const emptyTitle = parseTestDefinition("a.json", {
      version: 1,
      token: "sample-01",
      title: "   ",
      questions: [validQuestion],
    });
    expect(emptyTitle.ok).toBe(false);

    const longTitle = parseTestDefinition("a.json", {
      version: 1,
      token: "sample-01",
      title: "T".repeat(161),
      questions: [validQuestion],
    });
    expect(longTitle.ok).toBe(false);

    const badDate = parseTestDefinition("a.json", {
      version: 1,
      token: "sample-01",
      title: "Valid",
      createdAt: "not-a-date",
      questions: [validQuestion],
    });
    expect(badDate.ok).toBe(false);
  });

  it("rejects invalid settings values", () => {
    const invalidMinutes = [0, -5, 1.5, 301, "15"];
    for (const timeLimitMinutes of invalidMinutes) {
      const res = parseTestDefinition("a.json", {
        version: 1,
        token: "sample-01",
        title: "Valid",
        settings: { timeLimitMinutes },
        questions: [validQuestion],
      });
      expect(res.ok).toBe(false);
    }

    const badFlag = parseTestDefinition("a.json", {
      version: 1,
      token: "sample-01",
      title: "Valid",
      settings: { shuffleQuestions: "yes" },
      questions: [validQuestion],
    });
    expect(badFlag.ok).toBe(false);
  });

  it("rejects empty questions array and invalid question items", () => {
    const empty = parseTestDefinition("a.json", {
      version: 1,
      token: "sample-01",
      title: "Valid",
      questions: [],
    });
    expect(empty.ok).toBe(false);

    const badItem = parseTestDefinition("a.json", {
      version: 1,
      token: "sample-01",
      title: "Valid",
      questions: [{ category: "Tenses" }],
    });
    expect(badItem.ok).toBe(false);
    if ("code" in badItem) {
      expect(badItem.issues?.length).toBeGreaterThan(0);
    }
  });

  it("rejects duplicate QuestionIds within the same test", () => {
    const duplicate = parseTestDefinition("dup.json", {
      version: 1,
      token: "sample-01",
      title: "Duplicate Check",
      questions: [
        validQuestion,
        {
          ...validQuestion,
          category: " tenses ",
          subcategory: "past   simple",
        },
      ],
    });

    expect(duplicate.ok).toBe(false);
    if ("code" in duplicate) {
      expect(duplicate.code).toBe("INVALID_SCHEMA");
      expect(duplicate.issues?.some((issue) => /duplicate/i.test(issue.message))).toBe(true);
    }
  });
});

describe("loadTestByToken", () => {
  it("returns INVALID_TOKEN without calling fetch", async () => {
    const fetchMock = vi.fn();
    const result = await loadTestByToken("../secret", fetchMock as unknown as typeof fetch);

    expect(result.ok).toBe(false);
    if ("code" in result) expect(result.code).toBe("INVALID_TOKEN");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches ./tests/<token>.json with no-cache and returns the validated test", async () => {
    const payload = {
      version: 1,
      token: "sample-01",
      title: "Sample Test",
      questions: [validQuestion],
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => payload,
    });

    const result = await loadTestByToken("sample-01", fetchMock as unknown as typeof fetch);

    expect(fetchMock).toHaveBeenCalledWith("./tests/sample-01.json", { cache: "no-cache" });
    expect(result.ok).toBe(true);
    if ("test" in result) {
      expect(result.test.token).toBe("sample-01");
      expect(result.test.questions).toHaveLength(1);
    }
  });

  it("returns NOT_FOUND on HTTP 404", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
    });

    const result = await loadTestByToken("missing-test", fetchMock as unknown as typeof fetch);
    expect(result.ok).toBe(false);
    if ("code" in result) expect(result.code).toBe("NOT_FOUND");
  });

  it("returns NOT_FOUND when SPA static host returns 200 text/html fallback", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
      json: async () => {
        throw new SyntaxError("Unexpected token '<'");
      },
    });

    const result = await loadTestByToken("does-not-exist", fetchMock as unknown as typeof fetch);
    expect(result.ok).toBe(false);
    if ("code" in result) expect(result.code).toBe("NOT_FOUND");
  });

  it("returns NETWORK_ERROR on non-404 HTTP errors or rejected fetch", async () => {
    const serverErrorFetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const res500 = await loadTestByToken("sample-01", serverErrorFetch as unknown as typeof fetch);
    expect(res500.ok).toBe(false);
    if ("code" in res500) expect(res500.code).toBe("NETWORK_ERROR");

    const offlineFetch = vi.fn().mockRejectedValue(new Error("Offline"));
    const resOffline = await loadTestByToken("sample-01", offlineFetch as unknown as typeof fetch);
    expect(resOffline.ok).toBe(false);
    if ("code" in resOffline) expect(resOffline.code).toBe("NETWORK_ERROR");
  });

  it("returns INVALID_SCHEMA on malformed JSON or token mismatch", async () => {
    const badJsonFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("Unexpected token");
      },
    });
    const resBadJson = await loadTestByToken("sample-01", badJsonFetch as unknown as typeof fetch);
    expect(resBadJson.ok).toBe(false);
    if ("code" in resBadJson) expect(resBadJson.code).toBe("INVALID_SCHEMA");

    const mismatchFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        version: 1,
        token: "other-token",
        title: "Mismatch",
        questions: [validQuestion],
      }),
    });
    const resMismatch = await loadTestByToken("sample-01", mismatchFetch as unknown as typeof fetch);
    expect(resMismatch.ok).toBe(false);
    if ("code" in resMismatch) expect(resMismatch.code).toBe("INVALID_SCHEMA");
  });
});
