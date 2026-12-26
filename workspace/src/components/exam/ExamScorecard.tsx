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
import {
  computeTopicBreakdowns,
  getPerformanceBadge,
  getScoreRingMetrics,
} from "@/utils/scorecardAnalytics";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import ProgressBar from "@/components/ui/ProgressBar";
import ScoreRing from "@/components/exam/ScoreRing";
import ScorecardReviewItem from "@/components/exam/ScorecardReviewItem";

type ReviewFilter = "all" | "not_full" | "correct";

export type ExamScorecardProps = {
  result: ExamResult;
  settings: TestSettings;
  onRetake: () => void;
};

export default function ExamScorecard({
  result,
  settings,
  onRetake,
}: ExamScorecardProps) {
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const { copied, copy } = useCopyFeedback();

  const badge = useMemo(
    () => getPerformanceBadge(result.scoreOutOf10),
    [result.scoreOutOf10]
  );

  const clampedScore = useMemo(
    () => getScoreRingMetrics(result.scoreOutOf10).clampedScore,
    [result.scoreOutOf10]
  );

  const topicBreakdowns = useMemo(
    () => computeTopicBreakdowns(result.items, result.testSubject),
    [result.items, result.testSubject]
  );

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
      <Card className="p-6 sm:p-8 print:border-zinc-300 print:bg-white print:text-[#141210] print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)] print:text-zinc-600">
              Kết quả bài làm
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[color:var(--ink)] print:text-[#141210] sm:text-3xl">
              {result.testTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {result.testSubject && (
              <Pill className="font-medium text-[color:var(--ink)] print:border-zinc-300 print:bg-zinc-100 print:text-[#141210]">
                <BookOpen size={13} aria-hidden="true" />
                <span>{result.testSubject}</span>
              </Pill>
            )}
            {result.submitReason === "timeout" && (
              <Pill
                tone="bad"
                className="font-medium print:border-zinc-300 print:bg-white print:text-[#141210]"
              >
                Tự động nộp khi hết giờ
              </Pill>
            )}
            <Pill
              tone={badge.tone}
              className="font-semibold print:border-zinc-300 print:bg-white print:text-[#141210]"
            >
              Xếp loại: {badge.label}
            </Pill>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-4 sm:p-5 print:border-zinc-300 print:bg-white print:text-[#141210]">
            <ScoreRing scoreOutOf10={result.scoreOutOf10} />
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)] print:text-zinc-600">
                Điểm thang 10
              </div>
              <div className="font-mono text-xl font-bold tabular-nums text-[color:var(--ink)] print:text-[#141210]">
                {formatScoreOutOf10(clampedScore)}{" "}
                <span className="text-sm font-medium text-[color:var(--muted)] print:text-zinc-600">
                  / 10 điểm
                </span>
              </div>
              <div className="font-mono text-xs font-semibold tabular-nums text-[color:var(--ink)] print:text-[#141210]">
                {formatPoints(result.earnedPoints)} / {formatPoints(result.totalPoints)} điểm
              </div>
              <div className="space-y-0.5 text-xs text-[color:var(--muted)] print:text-zinc-600">
                <div>
                  Đúng hoàn toàn:{" "}
                  <span className="font-mono font-semibold tabular-nums text-[color:var(--ink)] print:text-[#141210]">
                    {result.correctCount} / {result.totalQuestions}
                  </span>{" "}
                  câu
                  {result.partialCount > 0 ? (
                    <>
                      {" "}
                      · Một phần:{" "}
                      <span className="font-mono font-semibold tabular-nums text-[color:var(--warn)] print:text-[#141210]">
                        {result.partialCount}
                      </span>
                    </>
                  ) : null}
                </div>
                <div>
                  Đã trả lời{" "}
                  <span className="font-mono font-semibold tabular-nums text-[color:var(--ink)] print:text-[#141210]">
                    {result.answeredCount} / {result.totalQuestions}
                  </span>{" "}
                  câu
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center space-y-3 rounded-2xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-4 sm:p-5 print:border-zinc-300 print:bg-white print:text-[#141210]">
            <div className="text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)] print:text-zinc-600">
              Độ chính xác theo chuyên đề
            </div>

            {topicBreakdowns.length > 0 ? (
              <div className="space-y-2.5">
                {topicBreakdowns.map((topic) => (
                  <div key={topic.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className="min-w-0 truncate font-medium text-[color:var(--ink)] print:text-[#141210]"
                        title={topic.label}
                      >
                        {topic.label}
                      </span>
                      <span className="shrink-0 font-mono font-semibold tabular-nums text-[color:var(--ink)] print:text-[#141210]">
                        {topic.accuracyPercent}%
                      </span>
                    </div>
                    <ProgressBar
                      value={topic.accuracyPercent}
                      max={100}
                      tone={topic.tone === "bad" ? "warn" : topic.tone}
                      label={`${topic.label}: ${topic.accuracyPercent}%`}
                      className={cn(
                        "h-1.5 rounded-full bg-[color:var(--border)] print:bg-zinc-200",
                        topic.tone === "accent" && "[&>div]:print:!bg-[#18181b]",
                        topic.tone === "bad" && "[&>div]:!bg-[color:var(--bad-solid)]"
                      )}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[color:var(--muted)] print:text-zinc-600">
                Chưa có dữ liệu chuyên đề.
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs text-[color:var(--muted)]">
          {result.studentName && (
            <Pill className="print:border-zinc-300 print:bg-zinc-100 print:text-[#141210]">
              <User size={13} aria-hidden="true" />
              <span>{result.studentName}</span>
            </Pill>
          )}
          <Pill className="print:border-zinc-300 print:bg-zinc-100 print:text-[#141210]">
            <Clock size={13} aria-hidden="true" />
            <span className="tabular-nums">
              Thời gian làm bài: {formatDuration(result.durationSeconds)}
            </span>
          </Pill>
          <Pill className="print:border-zinc-300 print:bg-zinc-100 print:text-[#141210]">
            <span className="tabular-nums">
              Nộp lúc {new Date(result.submittedAt).toLocaleString("vi-VN")}
            </span>
          </Pill>
        </div>

        <div className="no-print mt-6 flex flex-wrap items-center gap-2 border-t border-[color:var(--border)] pt-5">
          <Button type="button" variant="primary" onClick={handleCopySummary}>
            {copied ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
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
            className="ml-auto rounded px-1 py-0.5 text-xs font-medium text-[color:var(--muted)] underline-offset-4 hover:text-[color:var(--ink)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]"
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
              className="text-xl font-semibold tracking-tight text-[color:var(--ink)] print:text-[#141210]"
            >
              Chi tiết bài làm
            </h2>

            <div
              role="tablist"
              aria-label="Lọc câu hỏi đã chấm"
              className="no-print inline-flex rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-1"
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
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]",
                    filter === tab.id
                      ? "bg-[color:var(--accent)] text-[color:var(--accent-fg)]"
                      : "text-[color:var(--muted)] hover:text-[color:var(--ink)]"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <Card className="p-6 text-center text-sm text-[color:var(--muted)] print:border-zinc-300 print:bg-white print:text-[#141210] print:shadow-none">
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
        <Card className="flex items-center gap-3 p-5 text-sm text-[color:var(--muted)] print:border-zinc-300 print:bg-white print:text-[#141210] print:shadow-none">
          <EyeOff size={18} className="shrink-0" aria-hidden="true" />
          <span>Đáp án chi tiết và lời giải đã được ẩn cho bài kiểm tra này.</span>
        </Card>
      )}
    </div>
  );
}
