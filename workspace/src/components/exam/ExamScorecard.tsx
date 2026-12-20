import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Clock,
  Copy,
  EyeOff,
  Printer,
  RotateCcw,
  User,
} from "lucide-react";
import type { TestSettings } from "@/types/test";
import {
  formatDuration,
  formatPoints,
  formatScoreOutOf10,
  formatSummaryText,
  type ExamResult,
} from "@/utils/examSession";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import ScorecardReviewItem from "@/components/exam/ScorecardReviewItem";

type ReviewFilter = "all" | "not_full" | "correct";

type ExamScorecardProps = {
  result: ExamResult;
  settings: TestSettings;
  onRetake: () => void;
};

export default function ExamScorecard({ result, settings, onRetake }: ExamScorecardProps) {
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const { copied, copy } = useCopyFeedback();

  const notFullCount = result.totalQuestions - result.correctCount;
  const visibleItems = useMemo(
    () =>
      result.items
        .map((item, idx) => ({ item, number: idx + 1 }))
        .filter(({ item }) => {
          if (filter === "not_full") return !item.correct;
          if (filter === "correct") return item.correct;
          return true;
        }),
    [result.items, filter]
  );

  function handleCopySummary() {
    void copy(formatSummaryText(result));
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]">
              Kết quả bài làm
            </p>
            <h1 className="mt-1 font-[Fraunces] text-2xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-3xl">
              {result.testTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {result.testSubject && (
              <Pill className="font-medium text-[color:var(--ink)]">
                <BookOpen size={13} aria-hidden="true" />
                <span>{result.testSubject}</span>
              </Pill>
            )}
            {result.submitReason === "timeout" && (
              <Pill className="border-[color:var(--accent-2)] text-[color:var(--accent-2)]">
                Tự động nộp khi hết giờ
              </Pill>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl bg-black/[0.03] p-5 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04] sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]">
              Điểm (thang 10)
            </div>
            <div className="mt-1 flex items-baseline gap-1.5 font-[Fraunces]">
              <span className="text-4xl font-semibold text-[color:var(--ink)]">
                {formatScoreOutOf10(result.scoreOutOf10)}
              </span>
              <span className="text-lg text-[color:var(--muted)]">/ 10</span>
            </div>
          </div>

          <div className="flex flex-col justify-center sm:border-l sm:border-[color:var(--border)] sm:pl-5">
            <div className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]">
              Tổng điểm thô
            </div>
            <div className="mt-1 font-[Fraunces] text-2xl font-semibold text-[color:var(--ink)]">
              {formatPoints(result.earnedPoints)} / {formatPoints(result.totalPoints)} điểm
            </div>
            <div className="mt-1 space-y-0.5 text-xs text-[color:var(--muted)]">
              <div>
                Đúng hoàn toàn: {result.correctCount} / {result.totalQuestions} câu
                {result.partialCount > 0 ? ` · Một phần: ${result.partialCount}` : ""}
              </div>
              <div>
                Đã trả lời {result.answeredCount} / {result.totalQuestions} câu
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[color:var(--muted)]">
          {result.studentName && (
            <Pill>
              <User size={13} aria-hidden="true" />
              <span>{result.studentName}</span>
            </Pill>
          )}
          <Pill>
            <Clock size={13} aria-hidden="true" />
            <span>Thời gian làm bài: {formatDuration(result.durationSeconds)}</span>
          </Pill>
          <Pill>
            <span>Nộp lúc {new Date(result.submittedAt).toLocaleString("vi-VN")}</span>
          </Pill>
        </div>

        <div className="no-print mt-6 flex flex-wrap items-center gap-2 border-t border-[color:var(--border)] pt-5">
          <Button type="button" variant="primary" onClick={handleCopySummary}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copied ? "Đã sao chép" : "Sao chép kết quả"}</span>
          </Button>
          <Button type="button" variant="secondary" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" />
            <span>In / Lưu PDF</span>
          </Button>
          {settings.allowRetake && (
            <Button type="button" variant="secondary" onClick={onRetake}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Làm lại bài</span>
            </Button>
          )}
          <a
            href="#/"
            className="ml-auto text-xs font-medium text-[color:var(--muted)] underline-offset-4 hover:text-[color:var(--ink)] hover:underline"
          >
            Mở đề khác
          </a>
        </div>
        <span className="sr-only" aria-live="polite">
          {copied ? "Đã sao chép kết quả bài làm vào bộ nhớ tạm." : ""}
        </span>
      </Card>

      {settings.showExplanations ? (
        <section aria-labelledby="answer-review-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="answer-review-heading"
              className="font-[Fraunces] text-xl font-semibold text-[color:var(--ink)]"
            >
              Chi tiết bài làm
            </h2>

            <div
              role="tablist"
              aria-label="Lọc câu hỏi đã chấm"
              className="no-print inline-flex rounded-xl bg-black/[0.04] p-1 ring-1 ring-[color:var(--border)] dark:bg-white/[0.05]"
            >
              {(
                [
                  { id: "all", label: `Tất cả (${result.totalQuestions})` },
                  { id: "not_full", label: `Chưa đạt tối đa (${notFullCount})` },
                  { id: "correct", label: `Đúng hoàn toàn (${result.correctCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                    filter === tab.id
                      ? "bg-[color:var(--ink)] text-[color:var(--paper)]"
                      : "text-[color:var(--muted)] hover:text-[color:var(--ink)]"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <Card className="p-6 text-center text-sm text-[color:var(--muted)]">
              Không có câu hỏi nào phù hợp với bộ lọc này.
            </Card>
          ) : (
            <div className="space-y-3">
              {visibleItems.map(({ item, number }) => (
                <ScorecardReviewItem key={item.questionId} item={item} number={number} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <Card className="flex items-center gap-3 p-5 text-sm text-[color:var(--muted)]">
          <EyeOff size={18} className="shrink-0" aria-hidden="true" />
          <span>Đáp án chi tiết và lời giải đã được ẩn cho bài kiểm tra này.</span>
        </Card>
      )}
    </div>
  );
}
