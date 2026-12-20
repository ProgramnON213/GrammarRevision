import { describe, expect, it } from "vitest";
import type { ParsedQuestion } from "@/types/grammar";
import {
  clearStoredExam,
  getExamStorageKey,
  loadStoredExam,
  saveStoredExam,
  type ExamDraftRecord,
  type ExamSubmittedRecord,
  type StorageLike,
} from "@/utils/examStorage";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const sampleQuestions: ParsedQuestion[] = [
  {
    id: "q_mcq",
    question: {
      type: "mcq",
      subject: "Tiếng Anh",
      category: "Tenses",
      subcategory: "Past Simple",
      points: 0.25,
      question: "We _____ soccer yesterday.",
      options: ["play", "played"],
      correctAnswer: "played",
      explanation: "Regular verb.",
    },
  },
  {
    id: "q_ms",
    question: {
      type: "multi_select",
      subject: "Toán",
      category: "Số học",
      subcategory: "Số nguyên tố",
      points: 0.5,
      question: "Chọn số nguyên tố:",
      options: ["2", "4", "7"],
      correctAnswers: ["2", "7"],
      explanation: "2 và 7 là số nguyên tố.",
    },
  },
  {
    id: "q_tf",
    question: {
      type: "true_false",
      subject: "Hóa học",
      category: "Vô cơ",
      subcategory: "pH",
      points: 1,
      question: "Xét các mệnh đề:",
      statements: [
        { id: "a", text: "HCl là axit mạnh.", correct: true },
        { id: "b", text: "NaCl là bazơ.", correct: false },
      ],
      explanation: "Kiến thức cơ bản.",
    },
  },
];

const sampleDraft: ExamDraftRecord = {
  version: 2,
  status: "in_progress",
  token: "sample-multi-subject",
  studentName: "Nguyễn Văn A",
  questionOrder: ["q_mcq", "q_ms", "q_tf"],
  optionOrders: {
    q_mcq: ["played", "play"],
    q_ms: ["7", "2", "4"],
  },
  answers: {
    q_mcq: { type: "mcq", selected: "played" },
    q_ms: { type: "multi_select", selected: ["2", "7"] },
    q_tf: { type: "true_false", responses: { a: true } },
  },
  flaggedIds: ["q_tf"],
  currentIndex: 2,
  startedAt: "2026-12-19T10:00:00.000Z",
  endsAt: "2026-12-19T10:15:00.000Z",
  attemptCount: 1,
};

const sampleSubmitted: ExamSubmittedRecord = {
  version: 2,
  status: "submitted",
  token: "sample-multi-subject",
  attemptCount: 1,
  result: {
    token: "sample-multi-subject",
    testTitle: "Đề tổng hợp",
    testSubject: "Tổng hợp",
    studentName: "Nguyễn Văn A",
    startedAt: "2026-12-19T10:00:00.000Z",
    submittedAt: "2026-12-19T10:03:00.000Z",
    submitReason: "manual",
    durationSeconds: 180,
    totalQuestions: 3,
    answeredCount: 3,
    correctCount: 2,
    partialCount: 1,
    earnedPoints: 1.25,
    totalPoints: 1.75,
    scoreOutOf10: 7.14,
    items: [
      {
        questionId: "q_mcq",
        question: sampleQuestions[0].question,
        answer: { type: "mcq", selected: "played" },
        status: "correct",
        correct: true,
        earnedPoints: 0.25,
        maxPoints: 0.25,
      },
      {
        questionId: "q_ms",
        question: sampleQuestions[1].question,
        answer: { type: "multi_select", selected: ["2", "7"] },
        status: "correct",
        correct: true,
        earnedPoints: 0.5,
        maxPoints: 0.5,
      },
      {
        questionId: "q_tf",
        question: sampleQuestions[2].question,
        answer: { type: "true_false", responses: { a: true } },
        status: "partial",
        correct: false,
        earnedPoints: 0.5,
        maxPoints: 1,
        statementResults: [
          {
            id: "a",
            text: "HCl là axit mạnh.",
            chosen: true,
            expected: true,
            correct: true,
          },
          {
            id: "b",
            text: "NaCl là bazơ.",
            chosen: null,
            expected: false,
            correct: false,
          },
        ],
      },
    ],
  },
};

describe("examStorage v2", () => {
  it("uses versioned per-token storage keys under azota-exam-v2:", () => {
    expect(getExamStorageKey("sample-past-simple")).toBe("azota-exam-v2:sample-past-simple");
    expect(getExamStorageKey("other-test")).toBe("azota-exam-v2:other-test");
  });

  it("saves and loads a multi-type in-progress draft cleanly", () => {
    const storage = createMemoryStorage();
    expect(saveStoredExam("sample-multi-subject", sampleDraft, storage)).toBe(true);

    const loaded = loadStoredExam("sample-multi-subject", sampleQuestions, storage);
    expect(loaded).toEqual(sampleDraft);
  });

  it("isolates records across different test tokens and ignores legacy v1 storage", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      "azota-exam-v1:sample-multi-subject",
      JSON.stringify({ version: 1, status: "in_progress", token: "sample-multi-subject" })
    );
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();

    saveStoredExam("sample-multi-subject", sampleDraft, storage);
    expect(loadStoredExam("other-test", sampleQuestions, storage)).toBeNull();
  });

  it("saves, loads, and clears a v2 submitted record", () => {
    const storage = createMemoryStorage();
    saveStoredExam("sample-multi-subject", sampleSubmitted, storage);

    const loaded = loadStoredExam("sample-multi-subject", sampleQuestions, storage);
    expect(loaded).toEqual(sampleSubmitted);

    expect(clearStoredExam("sample-multi-subject", storage)).toBe(true);
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();
  });

  it("returns null on corrupted JSON, wrong version, or mismatched token", () => {
    const storage = createMemoryStorage();
    storage.setItem(getExamStorageKey("sample-multi-subject"), "{corrupt");
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();

    storage.setItem(
      getExamStorageKey("sample-multi-subject"),
      JSON.stringify({ ...sampleDraft, version: 1 })
    );
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();

    storage.setItem(
      getExamStorageKey("sample-multi-subject"),
      JSON.stringify({ ...sampleDraft, token: "wrong-token" })
    );
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();
  });

  it("drops malformed or mismatched answer entries in drafts without discarding valid answers", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      getExamStorageKey("sample-multi-subject"),
      JSON.stringify({
        ...sampleDraft,
        answers: {
          q_mcq: { type: "mcq", selected: "played" }, // valid
          q_ms: { type: "multi_select", selected: ["2", "999", "2"] }, // keep unique valid "2"
          q_tf: { type: "true_false", responses: { a: true, unknown: false, b: "yes" } }, // keep only a: true
        },
      })
    );

    const loaded = loadStoredExam("sample-multi-subject", sampleQuestions, storage);
    expect(loaded?.status).toBe("in_progress");
    if (loaded?.status === "in_progress") {
      expect(loaded.answers).toEqual({
        q_mcq: { type: "mcq", selected: "played" },
        q_ms: { type: "multi_select", selected: ["2"] },
        q_tf: { type: "true_false", responses: { a: true } },
      });
    }
  });

  it("invalidates stale drafts when question IDs or option sets changed", () => {
    const storage = createMemoryStorage();
    saveStoredExam("sample-multi-subject", sampleDraft, storage);

    const changedIds: ParsedQuestion[] = [
      sampleQuestions[0],
      sampleQuestions[1],
      { ...sampleQuestions[2], id: "q_tf_renamed" },
    ];
    expect(loadStoredExam("sample-multi-subject", changedIds, storage)).toBeNull();

    const changedOptions: ParsedQuestion[] = [
      {
        id: "q_mcq",
        question: {
          ...sampleQuestions[0].question,
          type: "mcq",
          options: ["play", "played-updated"],
          correctAnswer: "played-updated",
        },
      },
      sampleQuestions[1],
      sampleQuestions[2],
    ];
    expect(loadStoredExam("sample-multi-subject", changedOptions, storage)).toBeNull();
  });

  it("rejects submitted records with malformed graded items, wrong statementResults, or out-of-range scores", () => {
    const storage = createMemoryStorage();

    // Missing statementResults for true_false
    const missingStatements = {
      ...sampleSubmitted,
      result: {
        ...sampleSubmitted.result,
        items: sampleSubmitted.result.items.map((item) =>
          item.questionId === "q_tf" ? { ...item, statementResults: undefined } : item
        ),
      },
    };
    storage.setItem(getExamStorageKey("sample-multi-subject"), JSON.stringify(missingStatements));
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();

    // Out-of-range scoreOutOf10
    storage.setItem(
      getExamStorageKey("sample-multi-subject"),
      JSON.stringify({
        ...sampleSubmitted,
        result: { ...sampleSubmitted.result, scoreOutOf10: 12 },
      })
    );
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();

    // earnedPoints > totalPoints
    storage.setItem(
      getExamStorageKey("sample-multi-subject"),
      JSON.stringify({
        ...sampleSubmitted,
        result: { ...sampleSubmitted.result, earnedPoints: 5, totalPoints: 1.75 },
      })
    );
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();

    // totalQuestions mismatched with items.length or non-integer counts
    storage.setItem(
      getExamStorageKey("sample-multi-subject"),
      JSON.stringify({
        ...sampleSubmitted,
        result: { ...sampleSubmitted.result, totalQuestions: 99 },
      })
    );
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();

    storage.setItem(
      getExamStorageKey("sample-multi-subject"),
      JSON.stringify({
        ...sampleSubmitted,
        result: { ...sampleSubmitted.result, correctCount: 1.5 },
      })
    );
    expect(loadStoredExam("sample-multi-subject", sampleQuestions, storage)).toBeNull();
  });

  it("handles throwing storage backends gracefully", () => {
    const brokenStorage: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };

    expect(loadStoredExam("sample-multi-subject", sampleQuestions, brokenStorage)).toBeNull();
    expect(saveStoredExam("sample-multi-subject", sampleDraft, brokenStorage)).toBe(false);
    expect(clearStoredExam("sample-multi-subject", brokenStorage)).toBe(false);
  });
});
