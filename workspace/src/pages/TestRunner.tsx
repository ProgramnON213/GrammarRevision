import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Flag,
  Loader2,
  RefreshCw,
  Send,
} from "lucide-react";
import type { Question, QuestionId, QuestionType } from "@/types/grammar";
import type { TestLoadErrorCode } from "@/types/test";
import { useExamStore } from "@/stores/useExamStore";
import { getQuestionPoints } from "@/utils/questionValidation";
import { formatPoints, getAnswerProgressStatus } from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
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

function getQuestionTypeLabel(type: QuestionType): string {
  switch (type) {
    case "mcq":
      return "Trắc nghiệm";
    case "multi_select":
      return "Chọn nhiều đáp án";
    case "true_false":
      return "Đúng / Sai";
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

  const handleTimerExpire = useCallback(() => {
    setShowSubmitDialog(false);
    submitExam("timeout");
  }, [submitExam]);

  useEffect(() => {
    setShowSubmitDialog(false);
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
    if (phase !== "taking" || showSubmitDialog || !currentQuestionId || !currentQuestion) return;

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
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/5 text-[color:var(--accent-2)] dark:bg-white/10">
            <AlertCircle size={22} aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-[Fraunces] text-2xl font-semibold text-[color:var(--ink)]">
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
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[color:var(--card)] px-4 py-2 text-sm font-medium text-[color:var(--ink)] ring-1 ring-[color:var(--border)] transition hover:bg-white/70 dark:hover:bg-white/10"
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
  const showQuestionSubject =
    Boolean(currentQuestion.subject) && currentQuestion.subject !== test.subject;

  const shortcutHint =
    currentQuestion.type === "true_false"
      ? "Phím tắt: ←/→ chuyển câu · F đánh dấu"
      : `Phím tắt: 1–${Math.min(9, currentOptions.length)} chọn · ←/→ chuyển câu · F đánh dấu`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[color:var(--card)] px-4 py-3 ring-1 ring-[color:var(--border)] backdrop-blur sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-[Fraunces] text-lg font-semibold text-[color:var(--ink)]">
              {test.title}
            </h1>
            {test.subject && <Pill className="text-[11px]">{test.subject}</Pill>}
          </div>
          <p className="text-xs text-[color:var(--muted)]">
            {studentName ? `${studentName} · ` : ""}
            Hoàn thành {completedCount} / {questionOrder.length} câu
            {partialCount > 0 ? ` (${partialCount} câu làm dở)` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {endsAt && <ExamTimer endsAt={endsAt} onExpire={handleTimerExpire} />}

          <Button type="button" variant="primary" onClick={() => setShowSubmitDialog(true)}>
            <Send size={15} aria-hidden="true" />
            <span>Nộp bài</span>
          </Button>
        </div>
      </div>

      {storageWarning && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl bg-[color:var(--accent-2)]/10 px-4 py-2.5 text-xs font-medium text-[color:var(--accent-2)] ring-1 ring-[color:var(--accent-2)]/30"
        >
          <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
          <span>
            Trình duyệt không hỗ trợ lưu tạm — bài làm sẽ không được giữ lại nếu tải lại trang.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
        <Card className="min-w-0 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]">
                Câu {currentIndex + 1} / {questionOrder.length}
              </span>
              <Pill className="font-medium text-[color:var(--ink)]">
                {getQuestionTypeLabel(currentQuestion.type)}
              </Pill>
              <Pill>
                {showQuestionSubject ? `${currentQuestion.subject} · ` : ""}
                {currentQuestion.category} · {currentQuestion.subcategory}
              </Pill>
              <Pill>{formatPoints(questionPoints)} điểm</Pill>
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
              <span>{isFlagged ? "Đã đánh dấu" : "Đánh dấu"}</span>
            </Button>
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

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--border)] pt-5">
            <Button
              type="button"
              variant="secondary"
              disabled={currentIndex === 0}
              onClick={goPrev}
              className="disabled:opacity-40"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Câu trước</span>
            </Button>

            <span className="hidden text-[11px] text-[color:var(--muted)] sm:inline">
              {shortcutHint}
            </span>

            {isLastQuestion ? (
              <Button type="button" variant="primary" onClick={() => setShowSubmitDialog(true)}>
                <span>Kiểm tra &amp; Nộp bài</span>
                <Send size={15} aria-hidden="true" />
              </Button>
            ) : (
              <Button type="button" variant="primary" onClick={goNext}>
                <span>Câu tiếp</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Button>
            )}
          </div>
        </Card>

        <aside>
          <QuestionPalette
            questionOrder={questionOrder}
            questionMap={questionMap}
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
