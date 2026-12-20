import { describe, expect, it, vi } from "vitest";
import { createExamStore } from "@/stores/useExamStore";
import { getExamStorageKey, type StorageLike } from "@/utils/examStorage";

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

function createSampleV1Payload(overrides?: Record<string, unknown>) {
  return {
    version: 1,
    token: "sample-past-simple",
    title: "Past Simple — Quick Check",
    description: "5-question check",
    settings: {
      timeLimitMinutes: 10,
      shuffleQuestions: false,
      shuffleOptions: false,
      showExplanations: true,
      allowRetake: true,
      requireStudentName: true,
      ...(overrides ?? {}),
    },
    questions: [
      {
        category: "Tenses",
        subcategory: "Past Simple",
        question: "We _____ (play) soccer yesterday.",
        options: ["play", "played", "playing", "plays"],
        correctAnswer: "played",
        explanation: "Regular verb.",
      },
      {
        category: "Tenses",
        subcategory: "Past Simple",
        question: "She _____ (go) home.",
        options: ["goes", "went", "gone", "goed"],
        correctAnswer: "went",
        explanation: "Irregular verb.",
      },
    ],
  };
}

function createSampleV2MixedPayload(overrides?: Record<string, unknown>) {
  return {
    version: 2,
    token: "sample-multi-subject",
    title: "Đề tổng hợp V2",
    subject: "Tổng hợp",
    description: "Đề gồm 3 dạng câu hỏi",
    settings: {
      timeLimitMinutes: 15,
      shuffleQuestions: false,
      shuffleOptions: false,
      showExplanations: true,
      allowRetake: true,
      requireStudentName: false,
      ...(overrides ?? {}),
    },
    questions: [
      {
        type: "mcq",
        subject: "Toán",
        category: "Hàm số",
        subcategory: "Cực trị",
        points: 0.5,
        question: "Cực đại bằng?",
        options: ["1", "4"],
        correctAnswer: "4",
        explanation: "Bằng 4.",
      },
      {
        type: "multi_select",
        subject: "Toán",
        category: "Số học",
        subcategory: "Số nguyên tố",
        points: 0.5,
        question: "Chọn số nguyên tố:",
        options: ["2", "4", "7"],
        correctAnswers: ["2", "7"],
        explanation: "2 và 7.",
      },
      {
        type: "true_false",
        subject: "Hóa học",
        category: "Vô cơ",
        subcategory: "pH",
        points: 1,
        question: "Xét các mệnh đề:",
        statements: [
          { id: "a", text: "HCl là axit.", correct: true },
          { id: "b", text: "NaCl là bazơ.", correct: false },
          { id: "c", text: "NaOH là bazơ.", correct: true },
          { id: "d", text: "Nước có pH = 1.", correct: false },
        ],
        explanation: "Kiến thức cơ bản.",
      },
    ],
  };
}

function createFetchMock(payload: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  }) as unknown as typeof fetch;
}

describe("useExamStore", () => {
  it("loads a V1 test into intro phase, validates required student name, and completes full exam lifecycle", async () => {
    const storage = createMemoryStorage();
    let currentTime = Date.parse("2026-12-18T10:00:00.000Z");
    const store = createExamStore({
      fetchImpl: createFetchMock(createSampleV1Payload()),
      storage,
      now: () => currentTime,
    });

    await store.getState().loadTest("sample-past-simple");
    expect(store.getState().loadStatus).toBe("ready");
    expect(store.getState().phase).toBe("intro");

    expect(store.getState().startExam("   ")).toBe(false);
    expect(store.getState().phase).toBe("intro");

    expect(store.getState().startExam("Nguyen Van A")).toBe(true);
    expect(store.getState().phase).toBe("taking");
    expect(store.getState().endsAt).toBe("2026-12-18T10:10:00.000Z");

    const [q1, q2] = store.getState().questionOrder;
    store.getState().selectMcqAnswer(q1, "played");
    store.getState().toggleFlag(q2);
    store.getState().goNext();
    expect(store.getState().currentIndex).toBe(1);
    expect(store.getState().flaggedIds).toEqual([q2]);

    currentTime = Date.parse("2026-12-18T10:02:30.000Z");
    store.getState().submitExam("manual");

    const state = store.getState();
    expect(state.phase).toBe("submitted");
    expect(state.result?.correctCount).toBe(1);
    expect(state.result?.totalQuestions).toBe(2);
    expect(state.result?.scoreOutOf10).toBe(5);
    expect(state.result?.durationSeconds).toBe(150);

    // Second submit is a strict no-op
    currentTime = Date.parse("2026-12-18T10:05:00.000Z");
    store.getState().submitExam("manual");
    expect(store.getState().result?.durationSeconds).toBe(150);
  });

  it("handles mcq, multi_select (including toggle-off removal), and true_false across draft reload and MOET grading", async () => {
    const storage = createMemoryStorage();
    let currentTime = Date.parse("2026-12-19T10:00:00.000Z");
    const fetchImpl = createFetchMock(createSampleV2MixedPayload());

    const firstStore = createExamStore({ fetchImpl, storage, now: () => currentTime });
    await firstStore.getState().loadTest("sample-multi-subject");
    expect(firstStore.getState().startExam("Lê Minh")).toBe(true);

    const [qMcq, qMs, qTf] = firstStore.getState().questionOrder;

    firstStore.getState().selectMcqAnswer(qMcq, "4");
    firstStore.getState().toggleMultiSelectAnswer(qMs, "2");
    firstStore.getState().toggleMultiSelectAnswer(qMs, "2");
    // Toggling off the last multi_select option removes the answer key cleanly
    expect(firstStore.getState().answers[qMs]).toBeUndefined();

    firstStore.getState().toggleMultiSelectAnswer(qMs, "2");
    firstStore.getState().toggleMultiSelectAnswer(qMs, "7");

    // Partial Đúng/Sai: 3 right (a, b, c) and 1 wrong (d -> true instead of false) => 50% of 1 = 0.5
    firstStore.getState().setTrueFalseAnswer(qTf, "a", true);
    firstStore.getState().setTrueFalseAnswer(qTf, "b", false);
    firstStore.getState().setTrueFalseAnswer(qTf, "c", true);
    firstStore.getState().setTrueFalseAnswer(qTf, "d", true);
    firstStore.getState().goToQuestion(2);

    // Reload 4 minutes later and verify all 3 answer shapes survived
    currentTime = Date.parse("2026-12-19T10:04:00.000Z");
    const reloadedStore = createExamStore({ fetchImpl, storage, now: () => currentTime });
    await reloadedStore.getState().loadTest("sample-multi-subject");

    expect(reloadedStore.getState().phase).toBe("taking");
    expect(reloadedStore.getState().currentIndex).toBe(2);
    expect(reloadedStore.getState().answers).toEqual({
      [qMcq]: { type: "mcq", selected: "4" },
      [qMs]: { type: "multi_select", selected: ["2", "7"] },
      [qTf]: { type: "true_false", responses: { a: true, b: false, c: true, d: true } },
    });

    // Submit and verify weighted MOET 2025 score: (0.5 + 0.5 + 0.5) / 2.0 = 7.5 / 10
    reloadedStore.getState().submitExam("manual");
    const result = reloadedStore.getState().result;
    expect(result?.testSubject).toBe("Tổng hợp");
    expect(result?.earnedPoints).toBe(1.5);
    expect(result?.totalPoints).toBe(2);
    expect(result?.correctCount).toBe(2);
    expect(result?.partialCount).toBe(1);
    expect(result?.scoreOutOf10).toBe(7.5);
  });

  it("auto-submits immediately on reload when a persisted timed draft has expired", async () => {
    const storage = createMemoryStorage();
    let currentTime = Date.parse("2026-12-18T10:00:00.000Z");
    const fetchImpl = createFetchMock(createSampleV1Payload({ timeLimitMinutes: 5 }));

    const firstStore = createExamStore({ fetchImpl, storage, now: () => currentTime });
    await firstStore.getState().loadTest("sample-past-simple");
    firstStore.getState().startExam("Student Late");
    const [q1] = firstStore.getState().questionOrder;
    firstStore.getState().selectMcqAnswer(q1, "played");

    currentTime = Date.parse("2026-12-18T10:12:00.000Z");
    const reloadedStore = createExamStore({ fetchImpl, storage, now: () => currentTime });
    await reloadedStore.getState().loadTest("sample-past-simple");

    expect(reloadedStore.getState().phase).toBe("submitted");
    expect(reloadedStore.getState().result?.submitReason).toBe("timeout");
    expect(reloadedStore.getState().result?.submittedAt).toBe("2026-12-18T10:05:00.000Z");
    expect(reloadedStore.getState().result?.correctCount).toBe(1);
  });

  it("enforces allowRetake=false and supports retake when allowRetake=true", async () => {
    const storageLocked = createMemoryStorage();
    const lockedStore = createExamStore({
      fetchImpl: createFetchMock(
        createSampleV1Payload({ allowRetake: false, requireStudentName: false })
      ),
      storage: storageLocked,
      now: () => Date.parse("2026-12-18T10:00:00.000Z"),
    });

    await lockedStore.getState().loadTest("sample-past-simple");
    expect(lockedStore.getState().startExam("")).toBe(true);
    lockedStore.getState().submitExam("manual");
    expect(lockedStore.getState().phase).toBe("submitted");

    lockedStore.getState().retakeExam();
    expect(lockedStore.getState().phase).toBe("submitted");
    expect(storageLocked.getItem(getExamStorageKey("sample-past-simple"))).not.toBeNull();

    const storageOpen = createMemoryStorage();
    const openStore = createExamStore({
      fetchImpl: createFetchMock(
        createSampleV1Payload({ allowRetake: true, requireStudentName: false })
      ),
      storage: storageOpen,
      now: () => Date.parse("2026-12-18T10:00:00.000Z"),
    });

    await openStore.getState().loadTest("sample-past-simple");
    openStore.getState().startExam("");
    openStore.getState().submitExam("manual");
    openStore.getState().retakeExam();

    expect(openStore.getState().phase).toBe("intro");
    expect(openStore.getState().result).toBeNull();
    expect(storageOpen.getItem(getExamStorageKey("sample-past-simple"))).toBeNull();
  });

  it("surfaces typed load errors cleanly", async () => {
    const store = createExamStore({
      fetchImpl: createFetchMock({}, 404),
      storage: createMemoryStorage(),
    });

    await store.getState().loadTest("missing-test");
    expect(store.getState().loadStatus).toBe("error");
    expect(store.getState().errorCode).toBe("NOT_FOUND");
  });

  it("ignores unknown question IDs, cross-type actions, and invalid options or statement IDs", async () => {
    const store = createExamStore({
      fetchImpl: createFetchMock(createSampleV2MixedPayload()),
      storage: createMemoryStorage(),
      now: () => Date.parse("2026-12-19T10:00:00.000Z"),
    });

    await store.getState().loadTest("sample-multi-subject");
    store.getState().startExam("");
    const [qMcq, qMs, qTf] = store.getState().questionOrder;

    // Unknown IDs & forged values
    store.getState().selectMcqAnswer("q_nonexistent", "4");
    store.getState().selectMcqAnswer(qMcq, "forged-option");
    store.getState().toggleMultiSelectAnswer(qMs, "forged-option");
    store.getState().setTrueFalseAnswer(qTf, "z", true);
    store.getState().toggleFlag("q_nonexistent");

    // Cross-type mismatches
    store.getState().selectMcqAnswer(qMs, "2");
    store.getState().selectMcqAnswer(qTf, "a");
    store.getState().toggleMultiSelectAnswer(qMcq, "4");
    store.getState().setTrueFalseAnswer(qMcq, "a", true);

    expect(store.getState().answers).toEqual({});
    expect(store.getState().flaggedIds).toEqual([]);
  });

  it("flags storageWarning when localStorage writes fail during an exam", async () => {
    const failingStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    };
    const store = createExamStore({
      fetchImpl: createFetchMock(createSampleV1Payload({ requireStudentName: false })),
      storage: failingStorage,
      now: () => Date.parse("2026-12-18T10:00:00.000Z"),
    });

    await store.getState().loadTest("sample-past-simple");
    expect(store.getState().storageWarning).toBe(false);

    store.getState().startExam("");
    expect(store.getState().storageWarning).toBe(true);
  });
});
