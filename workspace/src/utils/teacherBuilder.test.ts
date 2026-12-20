import { describe, expect, it } from "vitest";
import type {
  McqQuestion,
  MultiSelectQuestion,
  ParsedQuestion,
  TrueFalseQuestion,
} from "@/types/grammar";
import { buildQuestionId } from "@/utils/questionValidation";
import {
  DEFAULT_TEST_SETTINGS,
  isValidTestToken,
  parseTestDefinition,
} from "@/utils/testPackage";
import {
  buildValidatedTestDefinition,
  generateTestToken,
  pickRandomQuestions,
  serializeTestDefinition,
  summarizeSelectedQuestions,
  type TeacherDraftInput,
} from "@/utils/teacherBuilder";

function makeParsedQuestion(index: number, overrides?: Partial<McqQuestion>): ParsedQuestion {
  const question: McqQuestion = {
    type: "mcq",
    subject: "Tiếng Anh",
    category: "Tenses",
    subcategory: "Past Simple",
    question: `Sample grammar prompt #${index} _____ yesterday.`,
    options: ["play", "played", "playing", "plays"],
    correctAnswer: "played",
    explanation: "Past Simple regular verb adds -ed.",
    ...overrides,
  };
  return {
    id: buildQuestionId(question),
    question,
  };
}

function makeMultiSelectQuestion(): ParsedQuestion {
  const question: MultiSelectQuestion = {
    type: "multi_select",
    subject: "Toán",
    category: "Số học",
    subcategory: "Số nguyên tố",
    points: 0.5,
    question: "Chọn các số nguyên tố:",
    options: ["2", "4", "7"],
    correctAnswers: ["2", "7"],
    explanation: "2 và 7 là số nguyên tố.",
  };
  return { id: buildQuestionId(question), question };
}

function makeTrueFalseQuestion(): ParsedQuestion {
  const question: TrueFalseQuestion = {
    type: "true_false",
    subject: "Hóa học",
    category: "Vô cơ",
    subcategory: "pH",
    points: 1,
    question: "Xét các mệnh đề:",
    statements: [
      { id: "a", text: "HCl là axit mạnh.", correct: true },
      { id: "b", text: "NaCl là bazơ.", correct: false },
      { id: "c", text: "NaOH là bazơ mạnh.", correct: true },
      { id: "d", text: "Nước có pH = 1.", correct: false },
    ],
    explanation: "Kiến thức axit-bazơ.",
  };
  return { id: buildQuestionId(question), question };
}

function fixedBytes(seed: number): (length: number) => Uint8Array {
  return (length: number) =>
    Uint8Array.from({ length }, (_, idx) => (seed + idx * 7) % 256);
}

describe("generateTestToken", () => {
  it("generates a 12-character valid alphanumeric token when no prefix is given", () => {
    const token = generateTestToken(undefined, fixedBytes(3));
    expect(token).toHaveLength(12);
    expect(token).toMatch(/^[a-z0-9]{12}$/);
    expect(isValidTestToken(token)).toBe(true);
  });

  it("slugifies prefix, strips diacritics and punctuation, and appends an 8-char suffix", () => {
    const token = generateTestToken("  Thì Quá Khứ Đơn: Unit #1!  ", fixedBytes(11));
    expect(token).toMatch(/^thi-qua-khu-don-unit-1-[a-z0-9]{8}$/);
    expect(isValidTestToken(token)).toBe(true);
  });

  it("caps long prefixes so the resulting token never exceeds 64 characters", () => {
    const longPrefix = "a".repeat(80);
    const token = generateTestToken(longPrefix, fixedBytes(5));
    expect(token.length).toBeLessThanOrEqual(64);
    expect(token).toMatch(/^a{32}-[a-z0-9]{8}$/);
    expect(isValidTestToken(token)).toBe(true);
  });

  it("falls back to a 12-character random token when prefix has no alphanumeric characters", () => {
    const token = generateTestToken("!!! --- ???", fixedBytes(19));
    expect(token).toHaveLength(12);
    expect(token).toMatch(/^[a-z0-9]{12}$/);
    expect(isValidTestToken(token)).toBe(true);
  });

  it("works with default crypto randomness without an injected byte generator", () => {
    const token = generateTestToken("Past Simple");
    expect(isValidTestToken(token)).toBe(true);
    expect(token).toMatch(/^past-simple-[a-z0-9]{8}$/);
  });
});

describe("pickRandomQuestions", () => {
  it("excludes already-selected IDs and never returns duplicates", () => {
    const pool = [1, 2, 3, 4, 5].map((i) => makeParsedQuestion(i));
    const exclude = new Set([pool[0].id, pool[2].id]);

    const picked = pickRandomQuestions(pool, 2, exclude, () => 0.4);
    expect(picked).toHaveLength(2);
    expect(picked.every((item) => !exclude.has(item.id))).toBe(true);
    expect(new Set(picked.map((item) => item.id)).size).toBe(2);
  });

  it("caps returned count at available non-excluded pool size", () => {
    const pool = [1, 2, 3].map((i) => makeParsedQuestion(i));
    const exclude = new Set([pool[1].id]);

    const picked = pickRandomQuestions(pool, 10, exclude, () => 0.2);
    expect(picked).toHaveLength(2);
    expect(picked.map((q) => q.id).sort()).toEqual([pool[0].id, pool[2].id].sort());
  });

  it("returns an empty array when count is zero or negative", () => {
    const pool = [1, 2, 3].map((i) => makeParsedQuestion(i));
    expect(pickRandomQuestions(pool, 0)).toEqual([]);
    expect(pickRandomQuestions(pool, -5)).toEqual([]);
  });

  it("is deterministic when given an injectable RNG", () => {
    const pool = [1, 2, 3, 4, 5, 6].map((i) => makeParsedQuestion(i));
    const makeRng = () => {
      let state = 42;
      return () => {
        state = (state * 1664525 + 1013904223) % 4294967296;
        return state / 4294967296;
      };
    };

    const first = pickRandomQuestions(pool, 4, undefined, makeRng());
    const second = pickRandomQuestions(pool, 4, undefined, makeRng());
    expect(first.map((q) => q.id)).toEqual(second.map((q) => q.id));
  });
});

describe("summarizeSelectedQuestions", () => {
  it("computes totalQuestions, rounded totalPoints, per-type counts, and sorted unique subjects", () => {
    const summary = summarizeSelectedQuestions([
      makeParsedQuestion(1, { points: 0.25 }),
      makeMultiSelectQuestion(),
      makeTrueFalseQuestion(),
      makeParsedQuestion(2, { points: 0.25 }),
    ]);

    expect(summary).toEqual({
      totalQuestions: 4,
      totalPoints: 2,
      byType: {
        mcq: 2,
        multi_select: 1,
        true_false: 1,
      },
      subjects: ["Hóa học", "Tiếng Anh", "Toán"],
    });
  });

  it("handles empty selections cleanly", () => {
    expect(summarizeSelectedQuestions([])).toEqual({
      totalQuestions: 0,
      totalPoints: 0,
      byType: { mcq: 0, multi_select: 0, true_false: 0 },
      subjects: [],
    });
  });
});

describe("buildValidatedTestDefinition & serializeTestDefinition", () => {
  it("assembles a valid V2 mixed-type TestDefinition with subject and round-trips through JSON", () => {
    const questions = [
      makeParsedQuestion(1, { points: 0.25 }),
      makeMultiSelectQuestion(),
      makeTrueFalseQuestion(),
    ];
    const draft: TeacherDraftInput = {
      token: "  de-tong-hop-a1b2c3d4  ",
      title: "  Đề kiểm tra tổng hợp V2  ",
      subject: "  Tổng hợp  ",
      description: "  Kiểm tra 15 phút.  ",
      createdAt: "2026-12-20T12:00:00.000Z",
      settings: {
        ...DEFAULT_TEST_SETTINGS,
        timeLimitMinutes: 15,
        shuffleQuestions: true,
        requireStudentName: true,
      },
      questions,
    };

    const result = buildValidatedTestDefinition(draft);
    expect(result.ok).toBe(true);
    if (!("definition" in result)) return;

    expect(result.definition.version).toBe(2);
    expect(result.definition.token).toBe("de-tong-hop-a1b2c3d4");
    expect(result.definition.title).toBe("Đề kiểm tra tổng hợp V2");
    expect(result.definition.subject).toBe("Tổng hợp");
    expect(result.definition.description).toBe("Kiểm tra 15 phút.");
    expect(result.definition.questions).toHaveLength(3);

    const json = serializeTestDefinition(result.definition);
    expect(json.endsWith("\n")).toBe(true);

    const reparsed = parseTestDefinition(
      `${result.definition.token}.json`,
      JSON.parse(json),
      result.definition.token
    );
    expect(reparsed.ok).toBe(true);
    if ("test" in reparsed) {
      expect(reparsed.test.version).toBe(2);
      expect(reparsed.test.subject).toBe("Tổng hợp");
      expect(reparsed.test.title).toBe("Đề kiểm tra tổng hợp V2");
      expect(reparsed.test.settings.timeLimitMinutes).toBe(15);
      expect(reparsed.test.questions).toHaveLength(3);
    }
  });

  it("omits empty description and empty subject from the serialized TestDefinition", () => {
    const draft: TeacherDraftInput = {
      token: "unit-1-abcd1234",
      title: "Unit 1 Check",
      subject: "   ",
      description: "   ",
      createdAt: "2026-12-20T12:00:00.000Z",
      settings: { ...DEFAULT_TEST_SETTINGS },
      questions: [makeParsedQuestion(1)],
    };

    const result = buildValidatedTestDefinition(draft);
    expect(result.ok).toBe(true);
    if ("definition" in result) {
      expect(result.definition.version).toBe(2);
      expect(result.definition.subject).toBeUndefined();
      expect(result.definition.description).toBeUndefined();
    }
  });

  it("rejects empty title, invalid token, empty questions, and duplicate questions", () => {
    const q1 = makeParsedQuestion(1);

    const noTitle = buildValidatedTestDefinition({
      token: "valid-token-1234",
      title: "   ",
      settings: { ...DEFAULT_TEST_SETTINGS },
      questions: [q1],
    });
    expect(noTitle.ok).toBe(false);

    const badToken = buildValidatedTestDefinition({
      token: "../bad",
      title: "Valid Title",
      settings: { ...DEFAULT_TEST_SETTINGS },
      questions: [q1],
    });
    expect(badToken.ok).toBe(false);

    const noQuestions = buildValidatedTestDefinition({
      token: "valid-token-1234",
      title: "Valid Title",
      settings: { ...DEFAULT_TEST_SETTINGS },
      questions: [],
    });
    expect(noQuestions.ok).toBe(false);

    const dupQuestions = buildValidatedTestDefinition({
      token: "valid-token-1234",
      title: "Valid Title",
      settings: { ...DEFAULT_TEST_SETTINGS },
      questions: [q1, q1],
    });
    expect(dupQuestions.ok).toBe(false);
  });
});
