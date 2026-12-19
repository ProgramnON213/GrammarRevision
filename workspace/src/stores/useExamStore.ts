import { create } from "zustand";
import type { QuestionId } from "@/types/grammar";
import type { LoadedTest, TestLoadErrorCode } from "@/types/test";
import { loadTestByToken } from "@/utils/testPackage";
import {
  gradeExam,
  prepareExamOrder,
  type ExamResult,
  type SubmitReason,
} from "@/utils/examSession";
import {
  clearStoredExam,
  loadStoredExam,
  saveStoredExam,
  type ExamDraftRecord,
  type ExamSubmittedRecord,
  type StorageLike,
} from "@/utils/examStorage";

export type ExamLoadStatus = "idle" | "loading" | "ready" | "error";
export type ExamPhase = "intro" | "taking" | "submitted";

export type ExamStoreDeps = {
  fetchImpl?: typeof fetch;
  storage?: StorageLike | null;
  now?: () => number;
  rng?: () => number;
};

export type ExamState = {
  activeToken: string | null;
  loadStatus: ExamLoadStatus;
  errorCode: TestLoadErrorCode | null;
  errorMessage: string | null;
  phase: ExamPhase;
  test: LoadedTest | null;
  studentName: string;
  questionOrder: QuestionId[];
  optionOrders: Record<QuestionId, string[]>;
  answers: Record<QuestionId, string>;
  flaggedIds: QuestionId[];
  currentIndex: number;
  startedAt: string | null;
  endsAt: string | null;
  result: ExamResult | null;
  attemptCount: number;
  storageWarning: boolean;

  loadTest: (token: string) => Promise<void>;
  startExam: (studentName: string) => boolean;
  selectAnswer: (questionId: QuestionId, option: string) => void;
  toggleFlag: (questionId: QuestionId) => void;
  goToQuestion: (index: number) => void;
  goNext: () => void;
  goPrev: () => void;
  submitExam: (reason?: SubmitReason) => void;
  retakeExam: () => void;
  reset: () => void;
};

const INITIAL_DATA = {
  activeToken: null as string | null,
  loadStatus: "idle" as ExamLoadStatus,
  errorCode: null as TestLoadErrorCode | null,
  errorMessage: null as string | null,
  phase: "intro" as ExamPhase,
  test: null as LoadedTest | null,
  studentName: "",
  questionOrder: [] as QuestionId[],
  optionOrders: {} as Record<QuestionId, string[]>,
  answers: {} as Record<QuestionId, string>,
  flaggedIds: [] as QuestionId[],
  currentIndex: 0,
  startedAt: null as string | null,
  endsAt: null as string | null,
  result: null as ExamResult | null,
  attemptCount: 0,
  storageWarning: false,
};

export function createExamStore(deps: ExamStoreDeps = {}) {
  const getNow = () => (deps.now ? deps.now() : Date.now());
  const getRng = () => deps.rng ?? Math.random;
  let requestSeq = 0;

  function persistDraft(state: ExamState): boolean {
    if (!state.test || state.phase !== "taking" || !state.startedAt) return true;
    const draft: ExamDraftRecord = {
      version: 1,
      status: "in_progress",
      token: state.test.token,
      studentName: state.studentName,
      questionOrder: state.questionOrder,
      optionOrders: state.optionOrders,
      answers: state.answers,
      flaggedIds: state.flaggedIds,
      currentIndex: state.currentIndex,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      attemptCount: state.attemptCount,
    };
    return saveStoredExam(state.test.token, draft, deps.storage);
  }

  return create<ExamState>((set, get) => {
    const syncDraft = () => {
      const saved = persistDraft(get());
      if (get().storageWarning !== !saved) {
        set({ storageWarning: !saved });
      }
    };

    return {
      ...INITIAL_DATA,

    loadTest: async (token: string) => {
      requestSeq += 1;
      const mySeq = requestSeq;

      set({
        ...INITIAL_DATA,
        activeToken: token,
        loadStatus: "loading",
      });

      const loaded = await loadTestByToken(token, deps.fetchImpl);
      if (mySeq !== requestSeq) return;

      if ("code" in loaded) {
        set({
          ...INITIAL_DATA,
          activeToken: token,
          loadStatus: "error",
          errorCode: loaded.code,
          errorMessage: loaded.message,
        });
        return;
      }

      const test = loaded.test;
      const expectedIds = test.questions.map((q) => q.id);
      const expectedOptions = Object.fromEntries(
        test.questions.map((q) => [q.id, q.question.type === "true_false" ? [] : q.question.options])
      );
      const stored = loadStoredExam(test.token, expectedIds, deps.storage, expectedOptions);

      if (stored && stored.status === "submitted") {
        set({
          ...INITIAL_DATA,
          activeToken: test.token,
          loadStatus: "ready",
          phase: "submitted",
          test,
          studentName: stored.result.studentName,
          result: stored.result,
          attemptCount: stored.attemptCount,
        });
        return;
      }

      if (stored && stored.status === "in_progress") {
        if (stored.endsAt && getNow() >= Date.parse(stored.endsAt)) {
          const result = gradeExam({
            test,
            questionOrder: stored.questionOrder,
            answers: stored.answers,
            studentName: stored.studentName,
            startedAt: stored.startedAt,
            submittedAt: stored.endsAt,
            submitReason: "timeout",
          });
          const submittedRecord: ExamSubmittedRecord = {
            version: 1,
            status: "submitted",
            token: test.token,
            result,
            attemptCount: stored.attemptCount,
          };
          const saved = saveStoredExam(test.token, submittedRecord, deps.storage);

          set({
            ...INITIAL_DATA,
            activeToken: test.token,
            loadStatus: "ready",
            phase: "submitted",
            test,
            studentName: stored.studentName,
            questionOrder: stored.questionOrder,
            optionOrders: stored.optionOrders,
            answers: stored.answers,
            flaggedIds: stored.flaggedIds,
            currentIndex: stored.currentIndex,
            startedAt: stored.startedAt,
            endsAt: stored.endsAt,
            result,
            attemptCount: stored.attemptCount,
            storageWarning: !saved,
          });
          return;
        }

        set({
          ...INITIAL_DATA,
          activeToken: test.token,
          loadStatus: "ready",
          phase: "taking",
          test,
          studentName: stored.studentName,
          questionOrder: stored.questionOrder,
          optionOrders: stored.optionOrders,
          answers: stored.answers,
          flaggedIds: stored.flaggedIds,
          currentIndex: stored.currentIndex,
          startedAt: stored.startedAt,
          endsAt: stored.endsAt,
          attemptCount: stored.attemptCount,
        });
        return;
      }

      set({
        ...INITIAL_DATA,
        activeToken: test.token,
        loadStatus: "ready",
        phase: "intro",
        test,
      });
    },

    startExam: (rawStudentName: string) => {
      const state = get();
      if (state.loadStatus !== "ready" || !state.test || state.phase !== "intro") {
        return false;
      }

      const trimmedName = rawStudentName.trim().slice(0, 80);
      if (state.test.settings.requireStudentName && trimmedName.length === 0) {
        return false;
      }

      const { questionOrder, optionOrders } = prepareExamOrder(state.test, getRng());
      const nowMs = getNow();
      const startedAt = new Date(nowMs).toISOString();
      const endsAt =
        state.test.settings.timeLimitMinutes !== null
          ? new Date(nowMs + state.test.settings.timeLimitMinutes * 60_000).toISOString()
          : null;
      const attemptCount = state.attemptCount + 1;

      set({
        phase: "taking",
        studentName: trimmedName,
        questionOrder,
        optionOrders,
        answers: {},
        flaggedIds: [],
        currentIndex: 0,
        startedAt,
        endsAt,
        result: null,
        attemptCount,
      });

      syncDraft();
      return true;
    },

    selectAnswer: (questionId: QuestionId, option: string) => {
      const state = get();
      if (state.phase !== "taking" || !state.test) return;
      if (!state.questionOrder.includes(questionId)) return;
      const validOptions = state.optionOrders[questionId];
      if (!validOptions || !validOptions.includes(option)) return;

      set((s) => ({
        answers: { ...s.answers, [questionId]: option },
      }));
      syncDraft();
    },

    toggleFlag: (questionId: QuestionId) => {
      const state = get();
      if (state.phase !== "taking" || !state.test) return;
      if (!state.questionOrder.includes(questionId)) return;

      set((s) => {
        const exists = s.flaggedIds.includes(questionId);
        const flaggedIds = exists
          ? s.flaggedIds.filter((id) => id !== questionId)
          : [...s.flaggedIds, questionId];
        return { flaggedIds };
      });
      syncDraft();
    },

    goToQuestion: (index: number) => {
      const state = get();
      if (state.phase !== "taking" || state.questionOrder.length === 0) return;

      const clamped = Math.min(Math.max(0, index), state.questionOrder.length - 1);
      if (clamped === state.currentIndex) return;

      set({ currentIndex: clamped });
      syncDraft();
    },

    goNext: () => {
      const state = get();
      state.goToQuestion(state.currentIndex + 1);
    },

    goPrev: () => {
      const state = get();
      state.goToQuestion(state.currentIndex - 1);
    },

    submitExam: (reason: SubmitReason = "manual") => {
      const state = get();
      if (state.phase !== "taking" || !state.test || !state.startedAt) return;

      const submittedAt =
        reason === "timeout" && state.endsAt
          ? state.endsAt
          : new Date(getNow()).toISOString();

      const result = gradeExam({
        test: state.test,
        questionOrder: state.questionOrder,
        answers: state.answers,
        studentName: state.studentName,
        startedAt: state.startedAt,
        submittedAt,
        submitReason: reason,
      });

      const submittedRecord: ExamSubmittedRecord = {
        version: 1,
        status: "submitted",
        token: state.test.token,
        result,
        attemptCount: state.attemptCount,
      };
      const saved = saveStoredExam(state.test.token, submittedRecord, deps.storage);

      set({
        phase: "submitted",
        result,
        storageWarning: !saved,
      });
    },

    retakeExam: () => {
      const state = get();
      if (state.phase !== "submitted" || !state.test || !state.test.settings.allowRetake) {
        return;
      }

      clearStoredExam(state.test.token, deps.storage);

      set({
        phase: "intro",
        questionOrder: [],
        optionOrders: {},
        answers: {},
        flaggedIds: [],
        currentIndex: 0,
        startedAt: null,
        endsAt: null,
        result: null,
        storageWarning: false,
      });
    },

    reset: () => {
      requestSeq += 1;
      set({ ...INITIAL_DATA });
    },
    };
  });
}

export const useExamStore = createExamStore();
