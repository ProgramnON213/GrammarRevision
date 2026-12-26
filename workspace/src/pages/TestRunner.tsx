import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ChevronUp,
  Flag,
  LayoutGrid,
  Loader2,
  RefreshCw,
  Send,
} from "lucide-react";
import type { Question, QuestionId } from "@/types/grammar";
import type { TestLoadErrorCode } from "@/types/test";
import { useExamStore } from "@/stores/useExamStore";
import { useShellFocusMode } from "@/hooks/useShellFocusMode";
import { getQuestionPoints, getQuestionTypeLabel } from "@/utils/questionValidation";
import { formatPoints, getAnswerProgressStatus } from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import ProgressBar from "@/components/ui/ProgressBar";
import { RichContent } from "@/components/rich/RichContent";
import ExamIntro from "@/components/exam/ExamIntro";
import ExamTimer from "@/components/exam/ExamTimer";
import QuestionPalette from "@/components/exam/QuestionPalette";
import QuestionAnswerInput from "@/components/exam/QuestionAnswerInput";
import SubmitConfirmDialog from "@/components/exam/SubmitConfirmDialog";
import ExamScorecard from "@/components/exam/ExamScorecard";

function getLocalizedError(errorCode: TestLoadErrorCode | null): {
  title: string;
  message: string;
} {
  switch (errorCode) {
    case "INVALID_TOKEN":
      return {
        title: "Đường dẫn đề thi không hợp lệ",
        message: "Liên kết hoặc mã đề không đúng định dạng. Vui lòng kiểm tra lại với giáo viên.",
      };
    case "NOT_FOUND":
      return {
        title: "Không tìm thấy đề thi",
        message: "Không tìm thấy bài kiểm tra này. Vui lòng kiểm tra lại mã đề hoặc liên kết.",
      };
    case "INVALID_SCHEMA":
      return {
        title: "Lỗi định dạng tệp đề thi",
        message: "Tệp đề thi có lỗi cấu trúc dữ liệu. Vui lòng thông báo cho giáo viên.",
      };
    default:
      return {
        title: "Không thể tải đề thi",
        message: "Lỗi kết nối mạng. Vui lòng kiểm tra đường truyền và thử lại.",
      };
  }
}

export default function TestRunner({ token }: { token: string }) {
  const loadStatus = useExamStore((s) => s.loadStatus);
  const errorCode = useExamStore((s) => s.errorCode);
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
  const storageWarning = useExamStore((s) => s.storageWarning);

  const loadTest = useExamStore((s) => s.loadTest);
  const startExam = useExamStore((s) => s.startExam);
  const selectMcqAnswer = useExamStore((s) => s.selectMcqAnswer);
  const toggleMultiSelectAnswer = useExamStore((s) => s.toggleMultiSelectAnswer);
  const setTrueFalseAnswer = useExamStore((s) => s.setTrueFalseAnswer);
  const toggleFlag = useExamStore((s) => s.toggleFlag);
  const goToQuestion = useExamStore((s) => s.goToQuestion);
  const goNext = useExamStore((s) => s.goNext);
  const goPrev = useExamStore((s) => s.goPrev);
  const submitExam = useExamStore((s) => s.submitExam);
  const retakeExam = useExamStore((s) => s.retakeExam);
  const reset = useExamStore((s) => s.reset);

  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [showPaletteDrawer, setShowPaletteDrawer] = useState(false);
  const paletteTriggerRef = useRef<HTMLButtonElement>(null);

  useShellFocusMode(loadStatus === "ready" && phase === "taking" && Boolean(test));

  const handleTimerExpire = useCallback(() => {
    setShowSubmitDialog(false);
    setShowPaletteDrawer(false);
    submitExam("timeout");
  }, [submitExam]);

  useEffect(() => {
    setShowSubmitDialog(false);
    setShowPaletteDrawer(false);
    void loadTest(token);
    return () => {
      reset();
    };
  }, [token, loadTest, reset]);

  const questionMap = useMemo<Map<QuestionId, Question>>(() => {
    if (!test) return new Map();
    return new Map(test.questions.map((q) => [q.id, q.question]));
  }, [test]);

  const currentQuestionId = questionOrder[currentIndex] ?? null;
  const currentQuestion = currentQuestionId ? questionMap.get(currentQuestionId) ?? null : null;
  const currentOptions = useMemo(
    () =>
      currentQuestionId && currentQuestion && currentQuestion.type !== "true_false"
        ? optionOrders[currentQuestionId] ?? currentQuestion.options
        : [],
    [currentQuestionId, optionOrders, currentQuestion]
  );

  const { completedCount, partialCount } = useMemo(() => {
    let completed = 0;
    let partial = 0;
    for (const id of questionOrder) {
      const q = questionMap.get(id);
      if (!q) continue;
      const status = getAnswerProgressStatus(q, answers[id]);
      if (status === "complete") completed += 1;
      else if (status === "partial") partial += 1;
    }
    return { completedCount: completed, partialCount: partial };
  }, [questionOrder, questionMap, answers]);

  useEffect(() => {
    if (
      phase !== "taking" ||
      showSubmitDialog ||
      showPaletteDrawer ||
      !currentQuestionId ||
      !currentQuestion
    ) {
      return;
    }

    const activeQuestionId = currentQuestionId;
    const activeQuestion = currentQuestion;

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
        toggleFlag(activeQuestionId);
        return;
      }

      if (activeQuestion.type === "true_false") return;

      const num = Number(event.key);
      if (Number.isInteger(num) && num >= 1 && num <= Math.min(9, currentOptions.length)) {
        event.preventDefault();
        const option = currentOptions[num - 1];
        if (activeQuestion.type === "mcq") {
          selectMcqAnswer(activeQuestionId, option);
        } else {
          toggleMultiSelectAnswer(activeQuestionId, option);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    phase,
    showSubmitDialog,
    showPaletteDrawer,
    currentQuestionId,
    currentQuestion,
    currentOptions,
    goPrev,
    goNext,
    toggleFlag,
    selectMcqAnswer,
    toggleMultiSelectAnswer,
  ]);

  if (loadStatus === "idle" || loadStatus === "loading") {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-lg items-center justify-center">
        <Card
          role="status"
          className="flex items-center gap-3 px-6 py-5 text-sm text-[color:var(--muted)]"
        >
          <Loader2
            size={18}
            className="animate-spin text-[color:var(--accent)]"
            aria-hidden="true"
          />
          <span>Đang tải đề thi...</span>
        </Card>
      </div>
    );
  }

  if (loadStatus === "error" || !test) {
    const localizedError = getLocalizedError(errorCode);
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-lg items-center justify-center">
        <Card role="alert" className="w-full p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[color:var(--bad-border)] bg-[color:var(--bad-soft)] text-[color:var(--bad)]">
            <AlertCircle size={22} aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[color:var(--ink)]">
            {localizedError.title}
          </h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">{localizedError.message}</p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {errorCode === "NETWORK_ERROR" && (
              <Button type="button" variant="primary" onClick={() => void loadTest(token)}>
                <RefreshCw size={15} aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            )}
            <a
              href="#/"
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--card)] px-4 py-2 text-sm font-medium text-[color:var(--ink)] transition-colors hover:bg-[color:var(--subtle)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Quay lại nhập mã đề</span>
            </a>
          </div>
        </Card>
      </div>
    );
  }

  if (phase === "intro") {
    return <ExamIntro test={test} initialStudentName={studentName} onStart={startExam} />;
  }

  if (phase === "submitted" && result) {
    return <ExamScorecard result={result} settings={test.settings} onRetake={retakeExam} />;
  }

  if (!currentQuestionId || !currentQuestion) {
    return null;
  }

  const isFlagged = flaggedIds.includes(currentQuestionId);
  const isLastQuestion = currentIndex === questionOrder.length - 1;
  const questionPoints = getQuestionPoints(currentQuestion);

  const shortcutHint =
    currentQuestion.type === "true_false"
      ? "Phím tắt: ←/→ chuyển câu · F đánh dấu"
      : `Phím tắt: 1–${Math.min(9, currentOptions.length)} chọn · ←/→ chuyển câu · F đánh dấu`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-[color:var(--border)] bg-[color:var(--card)]">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-[color:var(--ink)] sm:text-base">
              {test.title}
            </h1>
            <p className="truncate text-xs text-[color:var(--muted)]">
              {studentName ? `${studentName} · ` : ""}
              <span className="font-mono tabular-nums">
                {completedCount}/{questionOrder.length}
              </span>{" "}
              hoàn thành
              {partialCount > 0 ? ` (${partialCount} làm dở)` : ""}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {endsAt && <ExamTimer endsAt={endsAt} onExpire={handleTimerExpire} />}

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowSubmitDialog(true)}
              className="min-h-[36px] px-3.5"
            >
              <Send size={14} aria-hidden="true" />
              <span>Nộp bài</span>
            </Button>
          </div>
        </div>

        <ProgressBar
          value={completedCount}
          max={questionOrder.length}
          tone="ok"
          label="Tiến độ hoàn thành bài thi"
        />
      </header>

      {storageWarning && (
        <div className="mx-auto w-full max-w-3xl px-4 pt-4 sm:px-6">
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[color:var(--bad-border)] bg-[color:var(--bad-soft)] px-4 py-2.5 text-xs font-medium text-[color:var(--bad)]"
          >
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>
              Trình duyệt không hỗ trợ lưu tạm — bài làm sẽ không được giữ lại nếu tải lại trang.
            </span>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        <Card className="min-w-0 p-5 sm:p-7">
          <div className="flex items-center justify-between gap-2 border-b border-[color:var(--border)] pb-3">
            <div className="min-w-0 text-xs font-medium text-[color:var(--muted)]">
              <span className="font-mono font-semibold tabular-nums text-[color:var(--ink)]">
                Câu {currentIndex + 1} / {questionOrder.length}
              </span>
              {" · "}
              <span>{getQuestionTypeLabel(currentQuestion.type)}</span>
              {" · "}
              <span className="font-mono tabular-nums">{formatPoints(questionPoints)}</span> điểm
            </div>

            <button
              type="button"
              onClick={() => toggleFlag(currentQuestionId)}
              aria-pressed={isFlagged}
              className={cn(
                "inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]",
                isFlagged
                  ? "border-[color:var(--warn-border)] bg-[color:var(--warn-soft)] text-[color:var(--warn)]"
                  : "border-transparent text-[color:var(--muted)] hover:bg-[color:var(--subtle)] hover:text-[color:var(--ink)]"
              )}
            >
              <Flag size={13} aria-hidden="true" />
              <span>{isFlagged ? "Đã đánh dấu" : "Đánh dấu"}</span>
            </button>
          </div>

          <div className="mt-4">
            <RichContent
              content={currentQuestion.question}
              className="text-base font-medium leading-relaxed text-[color:var(--ink)] sm:text-lg"
            />
          </div>

          <QuestionAnswerInput
            questionId={currentQuestionId}
            questionNumber={currentIndex + 1}
            question={currentQuestion}
            options={currentOptions}
            answer={answers[currentQuestionId]}
            onSelectMcq={(option) => selectMcqAnswer(currentQuestionId, option)}
            onToggleMultiSelect={(option) => toggleMultiSelectAnswer(currentQuestionId, option)}
            onSetTrueFalse={(stmtId, val) => setTrueFalseAnswer(currentQuestionId, stmtId, val)}
          />

          <p className="mt-5 hidden text-[11px] text-[color:var(--muted)] sm:block">
            {shortcutHint}
          </p>
        </Card>
      </div>

      <nav
        aria-label="Điều hướng câu hỏi"
        className="sticky bottom-0 z-20 border-t border-[color:var(--border)] bg-[color:var(--card)]"
      >
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={currentIndex === 0}
            onClick={goPrev}
            className="min-h-[40px]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Trước</span>
          </Button>

          <button
            ref={paletteTriggerRef}
            type="button"
            onClick={() => setShowPaletteDrawer((prev) => !prev)}
            aria-expanded={showPaletteDrawer}
            aria-controls="question-palette-drawer"
            className={cn(
              "inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--subtle)] px-3.5 py-2 font-mono text-xs font-semibold tabular-nums text-[color:var(--ink)] transition-colors hover:bg-[color:var(--border)]/50",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--card)]"
            )}
          >
            <LayoutGrid size={14} aria-hidden="true" />
            <span>
              Câu {currentIndex + 1}/{questionOrder.length} · Danh sách
            </span>
            <ChevronUp
              size={14}
              aria-hidden="true"
              className={cn("transition-transform", showPaletteDrawer && "rotate-180")}
            />
          </button>

          {isLastQuestion ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowSubmitDialog(true)}
              className="min-h-[40px]"
            >
              <span>Kiểm tra &amp; Nộp bài</span>
              <Send size={14} aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={goNext}
              className="min-h-[40px]"
            >
              <span>Tiếp</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Button>
          )}
        </div>
      </nav>

      <QuestionPalette
        questionOrder={questionOrder}
        questionMap={questionMap}
        currentIndex={currentIndex}
        answers={answers}
        flaggedIds={flaggedIds}
        onSelectQuestion={goToQuestion}
        isOpen={showPaletteDrawer}
        onClose={() => setShowPaletteDrawer(false)}
        returnFocusRef={paletteTriggerRef}
      />

      <SubmitConfirmDialog
        isOpen={showSubmitDialog}
        totalQuestions={questionOrder.length}
        completedCount={completedCount}
        partialCount={partialCount}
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
