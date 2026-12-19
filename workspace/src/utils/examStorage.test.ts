import { describe, expect, it } from "vitest";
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

const sampleDraft: ExamDraftRecord = {
  version: 1,
  status: "in_progress",
  token: "sample-past-simple",
  studentName: "Nguyen Van A",
  questionOrder: ["q_1", "q_2"],
  optionOrders: {
    q_1: ["play", "played"],
    q_2: ["goes", "went"],
  },
  answers: { q_1: "played" },
  flaggedIds: ["q_2"],
  currentIndex: 1,
  startedAt: "2026-12-18T10:00:00.000Z",
  endsAt: "2026-12-18T10:10:00.000Z",
  attemptCount: 1,
};

const sampleSubmitted: ExamSubmittedRecord = {
  version: 1,
  status: "submitted",
  token: "sample-past-simple",
  attemptCount: 1,
  result: {
    token: "sample-past-simple",
    testTitle: "Past Simple",
    studentName: "Nguyen Van A",
    startedAt: "2026-12-18T10:00:00.000Z",
    submittedAt: "2026-12-18T10:03:00.000Z",
    submitReason: "manual",
    durationSeconds: 180,
    totalQuestions: 2,
    answeredCount: 2,
    correctCount: 2,
    scoreOutOf10: 10,
    items: [
      {
        questionId: "q_1",
        question: {
          type: "mcq",
          category: "Tenses",
          subcategory: "Past Simple",
          question: "Q1",
          options: ["play", "played"],
          correctAnswer: "played",
          explanation: "Regular verb.",
        },
        chosen: "played",
        correct: true,
      },
      {
        questionId: "q_2",
        question: {
          type: "mcq",
          category: "Tenses",
          subcategory: "Past Simple",
          question: "Q2",
          options: ["goes", "went"],
          correctAnswer: "went",
          explanation: "Irregular verb.",
        },
        chosen: "went",
        correct: true,
      },
    ],
  },
};

describe("examStorage", () => {
  it("uses per-token storage keys", () => {
    expect(getExamStorageKey("sample-past-simple")).toBe("azota-exam-v1:sample-past-simple");
    expect(getExamStorageKey("other-test")).toBe("azota-exam-v1:other-test");
  });

  it("saves and loads an in-progress draft cleanly", () => {
    const storage = createMemoryStorage();
    expect(saveStoredExam("sample-past-simple", sampleDraft, storage)).toBe(true);

    const loaded = loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage);
    expect(loaded).toEqual(sampleDraft);
  });

  it("isolates records across different test tokens", () => {
    const storage = createMemoryStorage();
    saveStoredExam("sample-past-simple", sampleDraft, storage);

    expect(loadStoredExam("other-test", ["q_1", "q_2"], storage)).toBeNull();
  });

  it("saves, loads, and clears a submitted record", () => {
    const storage = createMemoryStorage();
    saveStoredExam("sample-past-simple", sampleSubmitted, storage);

    const loaded = loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage);
    expect(loaded).toEqual(sampleSubmitted);

    expect(clearStoredExam("sample-past-simple", storage)).toBe(true);
    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage)).toBeNull();
  });

  it("returns null on corrupted JSON, wrong version, or mismatched token", () => {
    const storage = createMemoryStorage();
    storage.setItem(getExamStorageKey("sample-past-simple"), "{corrupt");
    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage)).toBeNull();

    storage.setItem(
      getExamStorageKey("sample-past-simple"),
      JSON.stringify({ ...sampleDraft, version: 99 })
    );
    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage)).toBeNull();

    storage.setItem(
      getExamStorageKey("sample-past-simple"),
      JSON.stringify({ ...sampleDraft, token: "wrong-token" })
    );
    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage)).toBeNull();
  });

  it("invalidates stale in-progress drafts when test question IDs changed", () => {
    const storage = createMemoryStorage();
    saveStoredExam("sample-past-simple", sampleDraft, storage);

    const loaded = loadStoredExam("sample-past-simple", ["q_1", "q_3"], storage);
    expect(loaded).toBeNull();
  });

  it("invalidates stale in-progress drafts when a question's answer options changed", () => {
    const storage = createMemoryStorage();
    saveStoredExam("sample-past-simple", sampleDraft, storage);

    const expectedOptions = {
      q_1: ["play", "played-fixed"],
      q_2: ["goes", "went"],
    };
    const loaded = loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage, expectedOptions);
    expect(loaded).toBeNull();
  });

  it("invalidates stale submitted records when test question IDs changed", () => {
    const storage = createMemoryStorage();
    saveStoredExam("sample-past-simple", sampleSubmitted, storage);

    const loaded = loadStoredExam("sample-past-simple", ["q_1", "q_3"], storage);
    expect(loaded).toBeNull();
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

    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], brokenStorage)).toBeNull();
    expect(saveStoredExam("sample-past-simple", sampleDraft, brokenStorage)).toBe(false);
    expect(clearStoredExam("sample-past-simple", brokenStorage)).toBe(false);
  });

  it("rejects submitted records with malformed graded items or out-of-range scores", () => {
    const storage = createMemoryStorage();

    storage.setItem(
      getExamStorageKey("sample-past-simple"),
      JSON.stringify({
        ...sampleSubmitted,
        result: { ...sampleSubmitted.result, items: [null] },
      })
    );
    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage)).toBeNull();

    storage.setItem(
      getExamStorageKey("sample-past-simple"),
      JSON.stringify({
        ...sampleSubmitted,
        result: {
          ...sampleSubmitted.result,
          items: [{ questionId: "q_1", question: { bad: true }, chosen: null, correct: false }],
        },
      })
    );
    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage)).toBeNull();

    storage.setItem(
      getExamStorageKey("sample-past-simple"),
      JSON.stringify({
        ...sampleSubmitted,
        result: { ...sampleSubmitted.result, scoreOutOf10: 99 },
      })
    );
    expect(loadStoredExam("sample-past-simple", ["q_1", "q_2"], storage)).toBeNull();
  });
});
