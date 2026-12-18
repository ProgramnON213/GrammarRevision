import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  EyeOff,
  Printer,
  RotateCcw,
  User,
  XCircle,
} from "lucide-react";
import type { TestSettings } from "@/types/test";
import {
  formatDuration,
  formatScoreOutOf10,
  formatSummaryText,
  type ExamResult,
} from "@/utils/examSession";
import { cn } from "@/lib/utils";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";

type ReviewFilter = "all" | "incorrect" | "correct";

type ExamScorecardProps = {
  result: ExamResult;
  settings: TestSettings;
  onRetake: () => void;
};

export default function ExamScorecard({ result, settings, onRetake }: ExamScorecardProps) {
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [copied, setCopied] = useState(false);

  const incorrectCount = result.totalQuestions - result.correctCount;
  const visibleItems = result.items
    .map((item, idx) => ({ item, number: idx + 1 }))
    .filter(({ item }) => {
      if (filter === "incorrect") return !item.correct;
      if (filter === "correct") return item.correct;
      return true;
    });

  async function handleCopySummary() {
    const text = formatSummaryText(result);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]">
              Test Result
            </p>
            <h1 className="mt-1 font-[Fraunces] text-2xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-3xl">
              {result.testTitle}
            </h1>
          </div>

          {result.submitReason === "timeout" && (
            <Pill className="border-[color:var(--accent-2)] text-[color:var(--accent-2)]">
              Auto-submitted on timeout
            </Pill>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl bg-black/[0.03] p-5 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04] sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]">
              Score (10-point scale)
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
              Correct answers
            </div>
            <div className="mt-1 font-[Fraunces] text-2xl font-semibold text-[color:var(--ink)]">
              {result.correctCount} / {result.totalQuestions}
            </div>
            <div className="mt-1 text-xs text-[color:var(--muted)]">
              {result.answeredCount} of {result.totalQuestions} answered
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
            <span>Time taken: {formatDuration(result.durationSeconds)}</span>
          </Pill>
          <Pill>
            <span>Submitted {new Date(result.submittedAt).toLocaleString()}</span>
          </Pill>
        </div>

        <div className="no-print mt-6 flex flex-wrap items-center gap-2 border-t border-[color:var(--border)] pt-5">
          <Button type="button" variant="primary" onClick={handleCopySummary}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copied ? "Copied summary" : "Copy summary"}</span>
          </Button>
          <Button type="button" variant="secondary" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" />
            <span>Print / Save PDF</span>
          </Button>
          {settings.allowRetake && (
            <Button type="button" variant="secondary" onClick={onRetake}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Retake test</span>
            </Button>
          )}
          <Link
            to="/"
            className="ml-auto text-xs font-medium text-[color:var(--muted)] underline-offset-4 hover:text-[color:var(--ink)] hover:underline"
          >
            Open another test
          </Link>
        </div>
        <span className="sr-only" aria-live="polite">
          {copied ? "Score summary copied to clipboard." : ""}
        </span>
      </Card>

      {settings.showExplanations ? (
        <section aria-labelledby="answer-review-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="answer-review-heading"
              className="font-[Fraunces] text-xl font-semibold text-[color:var(--ink)]"
            >
              Answer review
            </h2>

            <div
              role="tablist"
              aria-label="Filter reviewed questions"
              className="no-print inline-flex rounded-xl bg-black/[0.04] p-1 ring-1 ring-[color:var(--border)] dark:bg-white/[0.05]"
            >
              {(
                [
                  { id: "all", label: `All (${result.totalQuestions})` },
                  { id: "incorrect", label: `Incorrect (${incorrectCount})` },
                  { id: "correct", label: `Correct (${result.correctCount})` },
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
              No questions match this filter.
            </Card>
          ) : (
            <div className="space-y-3">
              {visibleItems.map(({ item, number }) => (
                <Card key={item.questionId} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[color:var(--muted)]">
                        Question {number}
                      </span>
                      <Pill>
                        {item.question.category} · {item.question.subcategory}
                      </Pill>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-xs font-semibold",
                        item.correct ? "text-emerald-700 dark:text-emerald-400" : "text-[color:var(--accent-2)]"
                      )}
                    >
                      {item.correct ? (
                        <>
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>Correct</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={14} aria-hidden="true" />
                          <span>{item.chosen === null ? "Unanswered" : "Incorrect"}</span>
                        </>
                      )}
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-medium text-[color:var(--ink)]">
                    {item.question.question}
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-lg bg-black/[0.03] px-3 py-2 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
                      <span className="block text-[11px] text-[color:var(--muted)]">
                        Your answer
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 block font-semibold",
                          item.correct
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-[color:var(--accent-2)]"
                        )}
                      >
                        {item.chosen ?? "Not answered"}
                      </span>
                    </div>

                    <div className="rounded-lg bg-black/[0.03] px-3 py-2 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
                      <span className="block text-[11px] text-[color:var(--muted)]">
                        Correct answer
                      </span>
                      <span className="mt-0.5 block font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.question.correctAnswer}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 rounded-lg bg-black/[0.025] px-3.5 py-2.5 text-xs leading-relaxed text-[color:var(--muted)] dark:bg-white/[0.03]">
                    <span className="font-semibold text-[color:var(--ink)]">Explanation: </span>
                    {item.question.explanation}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </section>
      ) : (
        <Card className="flex items-center gap-3 p-5 text-sm text-[color:var(--muted)]">
          <EyeOff size={18} className="shrink-0" aria-hidden="true" />
          <span>Detailed answers and explanations are hidden for this test.</span>
        </Card>
      )}
    </div>
  );
}
