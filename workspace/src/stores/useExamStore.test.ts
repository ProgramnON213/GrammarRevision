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

function createSamplePayload(overrides?: Record<string, unknown>) {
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

function createFetchMock(payload: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  }) as unknown as typeof fetch;
}

describe("useExamStore", () => {
  it("loads a test into intro phase, validates required student name, and completes full exam lifecycle", async () => {
    const storage = createMemoryStorage();
    let currentTime = Date.parse("2026-12-18T10:00:00.000Z");
    const store = createExamStore({
      fetchImpl: createFetchMock(createSamplePayload()),
      storage,
      now: () => currentTime,
    });

    await store.getState().loadTest("sample-past-simple");
    expect(store.getState().loadStatus).toBe("ready");
    expect(store.getState().phase).toBe("intro");

    // Blocks starting without student name when requireStudentName is true
    expect(store.getState().startExam("   ")).toBe(false);
    expect(store.getState().phase).toBe("intro");

    // Starts cleanly with student name
    expect(store.getState().startExam("Nguyen Van A")).toBe(true);
    expect(store.getState().phase).toBe("taking");
    expect(store.getState().endsAt).toBe("2026-12-18T10:10:00.000Z");

    const [q1, q2] = store.getState().questionOrder;
    store.getState().selectAnswer(q1, "played");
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

  it("resumes an unexpired in-progress draft on reload without losing answers", async () => {
    const storage = createMemoryStorage();
    let currentTime = Date.parse("2026-12-18T10:00:00.000Z");
    const fetchImpl = createFetchMock(createSamplePayload());

    const firstStore = createExamStore({ fetchImpl, storage, now: () => currentTime });
    await firstStore.getState().loadTest("sample-past-simple");
    firstStore.getState().startExam("Student One");
    const [q1] = firstStore.getState().questionOrder;
    firstStore.getState().selectAnswer(q1, "played");
    firstStore.getState().goNext();

    // Simulate reload 3 minutes later
    currentTime = Date.parse("2026-12-18T10:03:00.000Z");
    const reloadedStore = createExamStore({ fetchImpl, storage, now: () => currentTime });
    await reloadedStore.getState().loadTest("sample-past-simple");

    expect(reloadedStore.getState().phase).toBe("taking");
    expect(reloadedStore.getState().answers[q1]).toBe("played");
    expect(reloadedStore.getState().currentIndex).toBe(1);
    expect(reloadedStore.getState().endsAt).toBe("2026-12-18T10:10:00.000Z");
  });

  it("auto-submits immediately on reload when a persisted timed draft has expired", async () => {
    const storage = createMemoryStorage();
    let currentTime = Date.parse("2026-12-18T10:00:00.000Z");
    const fetchImpl = createFetchMock(createSamplePayload({ timeLimitMinutes: 5 }));

    const firstStore = createExamStore({ fetchImpl, storage, now: () => currentTime });
    await firstStore.getState().loadTest("sample-past-simple");
    firstStore.getState().startExam("Student Late");
    const [q1] = firstStore.getState().questionOrder;
    firstStore.getState().selectAnswer(q1, "played");

    // Simulate reload 12 minutes later (past endsAt 10:05:00)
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
        createSamplePayload({ allowRetake: false, requireStudentName: false })
      ),
      storage: storageLocked,
      now: () => Date.parse("2026-12-18T10:00:00.000Z"),
    });

    await lockedStore.getState().loadTest("sample-past-simple");
    expect(lockedStore.getState().startExam("")).toBe(true);
    lockedStore.getState().submitExam("manual");
    expect(lockedStore.getState().phase).toBe("submitted");

    // Retake must be blocked
    lockedStore.getState().retakeExam();
    expect(lockedStore.getState().phase).toBe("submitted");
    expect(storageLocked.getItem(getExamStorageKey("sample-past-simple"))).not.toBeNull();

    // Now test allowRetake=true
    const storageOpen = createMemoryStorage();
    const openStore = createExamStore({
      fetchImpl: createFetchMock(
        createSamplePayload({ allowRetake: true, requireStudentName: false })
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

  it("ignores unknown question IDs and options not belonging to the question", async () => {
    const store = createExamStore({
      fetchImpl: createFetchMock(createSamplePayload({ requireStudentName: false })),
      storage: createMemoryStorage(),
      now: () => Date.parse("2026-12-18T10:00:00.000Z"),
    });

    await store.getState().loadTest("sample-past-simple");
    store.getState().startExam("");
    const [q1] = store.getState().questionOrder;

    store.getState().selectAnswer("q_nonexistent", "played");
    store.getState().selectAnswer(q1, "forged-option");
    store.getState().toggleFlag("q_nonexistent");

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
      fetchImpl: createFetchMock(createSamplePayload({ requireStudentName: false })),
      storage: failingStorage,
      now: () => Date.parse("2026-12-18T10:00:00.000Z"),
    });

    await store.getState().loadTest("sample-past-simple");
    expect(store.getState().storageWarning).toBe(false);

    store.getState().startExam("");
    expect(store.getState().storageWarning).toBe(true);
  });
});
