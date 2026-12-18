import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Flag,
  Loader2,
  RefreshCw,
  Send,
} from "lucide-react";
import { useExamStore } from "@/stores/useExamStore";
import { formatRemainingTime } from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import ExamIntro from "@/components/exam/ExamIntro";
import QuestionPalette from "@/components/exam/QuestionPalette";
import SubmitConfirmDialog from "@/components/exam/SubmitConfirmDialog";
import ExamScorecard from "@/components/exam/ExamScorecard";

const OPTION_LABELS = ["A", "B", "C", "D", "E", "F"];

export default function TestRunner() {
  const { token = "" } = useParams<{ token: string }>();

  const loadStatus = useExamStore((s) => s.loadStatus);
  const errorCode = useExamStore((s) => s.errorCode);
  const errorMessage = useExamStore((s) => s.errorMessage);
  const phase = useExamStore((s) => s.phase);
  const test = useExamStore((s) => s.test);
  const studentName = useExamStore((s) => s.studentName);
  const questionOrder = useExamStore((s) => s.questionOrder);
  const optionOrders = useExamStore((s) => s.optionOrders);
  const answers = useExamStore((s) => s.answers);
  const flaggedIds = useExamStore((s) => s.flaggedIds);
  const currentIndex = useExamStore((s) => s.currentIndex);
  const endsAt = useExamStore((s) => s.endsAt);
  const result = useExamStore((s) => s.result);

  const loadTest = useExamStore((s) => s.loadTest);
  const startExam = useExamStore((s) => s.startExam);
  const selectAnswer = useExamStore((s) => s.selectAnswer);
  const toggleFlag = useExamStore((s) => s.toggleFlag);
  const goToQuestion = useExamStore((s) => s.goToQuestion);
  const goNext = useExamStore((s) => s.goNext);
  const goPrev = useExamStore((s) => s.goPrev);
  const submitExam = useExamStore((s) => s.submitExam);
  const retakeExam = useExamStore((s) => s.retakeExam);
  const reset = useExamStore((s) => s.reset);

  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    setShowSubmitDialog(false);
    void loadTest(token);
    return () => {
      reset();
    };
  }, [token, loadTest, reset]);

  useEffect(() => {
    if (phase !== "taking" || !endsAt) {
      setRemainingMs(null);
      return;
    }

    const endMs = Date.parse(endsAt);
    if (Number.isNaN(endMs)) {
      setRemainingMs(null);
      return;
    }

    const tick = () => {
      const left = endMs - Date.now();
      if (left <= 0) {
        setRemainingMs(0);
        setShowSubmitDialog(false);
        submitExam("timeout");
        return;
      }
      setRemainingMs(left);
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [phase, endsAt, submitExam]);

  const questionMap = useMemo(() => {
    if (!test) return new Map();
    return new Map(test.questions.map((q) => [q.id, q.question]));
  }, [test]);

  const currentQuestionId = questionOrder[currentIndex] ?? null;
  const currentQuestion = currentQuestionId ? questionMap.get(currentQuestionId) : null;
  const currentOptions = useMemo(
    () =>
      currentQuestionId
        ? optionOrders[currentQuestionId] ?? currentQuestion?.options ?? []
        : [],
    [currentQuestionId, optionOrders, currentQuestion]
  );

  useEffect(() => {
    if (phase !== "taking" || showSubmitDialog || !currentQuestionId) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
        return;
      }
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        toggleFlag(currentQuestionId);
        return;
      }

      const num = Number(event.key);
      if (Number.isInteger(num) && num >= 1 && num <= currentOptions.length) {
        event.preventDefault();
        selectAnswer(currentQuestionId, currentOptions[num - 1]);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    phase,
    showSubmitDialog,
    currentQuestionId,
    currentOptions,
    goPrev,
    goNext,
    toggleFlag,
    selectAnswer,
  ]);

  if (loadStatus === "idle" || loadStatus === "loading") {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-lg items-center justify-center">
        <Card role="status" className="flex items-center gap-3 px-6 py-5 text-sm text-[color:var(--muted)]">
          <Loader2 size={18} className="animate-spin text-[color:var(--accent)]" aria-hidden="true" />
          <span>Loading test...</span>
        </Card>
      </div>
    );
  }

  if (loadStatus === "error" || !test) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-lg items-center justify-center">
        <Card role="alert" className="w-full p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/5 text-[color:var(--accent-2)] dark:bg-white/10">
            <AlertCircle size={22} aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-[Fraunces] text-2xl font-semibold text-[color:var(--ink)]">
            {errorCode === "NOT_FOUND"
              ? "Test not found"
              : errorCode === "INVALID_TOKEN"
                ? "Invalid test link"
                : errorCode === "INVALID_SCHEMA"
                  ? "Test file error"
                  : "Unable to load test"}
          </h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            {errorMessage ?? "Please double-check your link with your teacher."}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {errorCode === "NETWORK_ERROR" && (
              <Button type="button" variant="primary" onClick={() => void loadTest(token)}>
                <RefreshCw size={15} aria-hidden="true" />
                <span>Try again</span>
              </Button>
            )}
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[color:var(--card)] px-4 py-2 text-sm font-medium text-[color:var(--ink)] ring-1 ring-[color:var(--border)] transition hover:bg-white/70 dark:hover:bg-white/10"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to test code entry</span>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <ExamIntro test={test} initialStudentName={studentName} onStart={startExam} />
    );
  }

  if (phase === "submitted" && result) {
    return (
      <ExamScorecard result={result} settings={test.settings} onRetake={retakeExam} />
    );
  }

  if (!currentQuestionId || !currentQuestion) {
    return null;
  }

  const answeredCount = questionOrder.filter((id) => Boolean(answers[id])).length;
  const chosenOption = answers[currentQuestionId] ?? null;
  const isFlagged = flaggedIds.includes(currentQuestionId);
  const isLastQuestion = currentIndex === questionOrder.length - 1;
  const isLowTime = remainingMs !== null && remainingMs <= 60_000;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[color:var(--card)] px-4 py-3 ring-1 ring-[color:var(--border)] backdrop-blur sm:px-5">
        <div className="min-w-0">
          <h1 className="truncate font-[Fraunces] text-lg font-semibold text-[color:var(--ink)]">
            {test.title}
          </h1>
          <p className="text-xs text-[color:var(--muted)]">
            {studentName ? `${studentName} · ` : ""}
            Answered {answeredCount} of {questionOrder.length}
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {remainingMs !== null && (
            <div
              aria-live="off"
              aria-label={`Time remaining ${formatRemainingTime(remainingMs)}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-sm font-semibold ring-1",
                isLowTime
                  ? "bg-[color:var(--accent-2)]/15 text-[color:var(--accent-2)] ring-[color:var(--accent-2)]/40"
                  : "bg-white/60 text-[color:var(--ink)] ring-[color:var(--border)] dark:bg-white/5"
              )}
            >
              <Clock size={15} aria-hidden="true" />
              <span>{formatRemainingTime(remainingMs)}</span>
            </div>
          )}

          <Button type="button" variant="primary" onClick={() => setShowSubmitDialog(true)}>
            <Send size={15} aria-hidden="true" />
            <span>Submit test</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
        <Card className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]">
                Question {currentIndex + 1} of {questionOrder.length}
              </span>
              <Pill>
                {currentQuestion.category} · {currentQuestion.subcategory}
              </Pill>
            </div>

            <Button
              type="button"
              variant="ghost"
              onClick={() => toggleFlag(currentQuestionId)}
              aria-pressed={isFlagged}
              className={cn(
                "px-3 py-1.5 text-xs",
                isFlagged && "bg-[color:var(--accent-2)]/15 text-[color:var(--accent-2)]"
              )}
            >
              <Flag size={14} aria-hidden="true" />
              <span>{isFlagged ? "Flagged" : "Flag"}</span>
            </Button>
          </div>

          <h2 className="mt-4 text-lg font-medium leading-relaxed text-[color:var(--ink)] sm:text-xl">
            {currentQuestion.question}
          </h2>

          <div
            role="radiogroup"
            aria-label={`Answer choices for question ${currentIndex + 1}`}
            className="mt-5 space-y-2.5"
          >
            {currentOptions.map((option, optIdx) => {
              const isSelected = chosenOption === option;
              const badge = OPTION_LABELS[optIdx] ?? String(optIdx + 1);

              return (
                <button
                  key={`${currentQuestionId}-${optIdx}`}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => selectAnswer(currentQuestionId, option)}
                  className={cn(
                    "flex w-full items-center gap-3.5 rounded-xl px-4 py-3.5 text-left text-sm transition",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]",
                    isSelected
                      ? "bg-[color:var(--ink)] text-[color:var(--paper)] shadow-[0_10px_24px_rgba(20,18,16,0.16)]"
                      : "bg-white/60 text-[color:var(--ink)] ring-1 ring-[color:var(--border)] hover:bg-black/[0.04] dark:bg-white/5 dark:hover:bg-white/10"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold",
                      isSelected
                        ? "bg-[color:var(--paper)]/15 text-[color:var(--paper)]"
                        : "bg-black/5 text-[color:var(--muted)] dark:bg-white/10"
                    )}
                  >
                    {badge}
                  </span>
                  <span className="leading-snug">{option}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--border)] pt-5">
            <Button
              type="button"
              variant="secondary"
              disabled={currentIndex === 0}
              onClick={goPrev}
              className="disabled:opacity-40"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Previous</span>
            </Button>

            <span className="hidden text-[11px] text-[color:var(--muted)] sm:inline">
              Keys: 1–{currentOptions.length} select · ←/→ move · F flag
            </span>

            {isLastQuestion ? (
              <Button type="button" variant="primary" onClick={() => setShowSubmitDialog(true)}>
                <span>Review &amp; submit</span>
                <Send size={15} aria-hidden="true" />
              </Button>
            ) : (
              <Button type="button" variant="primary" onClick={goNext}>
                <span>Next</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Button>
            )}
          </div>
        </Card>

        <aside>
          <QuestionPalette
            questionOrder={questionOrder}
            currentIndex={currentIndex}
            answers={answers}
            flaggedIds={flaggedIds}
            onSelectQuestion={goToQuestion}
          />
        </aside>
      </div>

      <SubmitConfirmDialog
        isOpen={showSubmitDialog}
        totalQuestions={questionOrder.length}
        answeredCount={answeredCount}
        flaggedCount={flaggedIds.length}
        onCancel={() => setShowSubmitDialog(false)}
        onConfirm={() => {
          setShowSubmitDialog(false);
          submitExam("manual");
        }}
      />
    </div>
  );
}
