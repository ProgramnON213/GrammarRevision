import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BookCheck, Clock, FileQuestion, Play, RotateCcw } from "lucide-react";
import type { LoadedTest } from "@/types/test";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";

type ExamIntroProps = {
  test: LoadedTest;
  initialStudentName: string;
  onStart: (studentName: string) => boolean;
};

export default function ExamIntro({ test, initialStudentName, onStart }: ExamIntroProps) {
  const [name, setName] = useState(initialStudentName);
  const [nameError, setNameError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const started = onStart(name);
    if (!started && test.settings.requireStudentName) {
      setNameError("Please enter your full name before starting the test.");
      return;
    }
    setNameError(null);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[color:var(--muted)] transition hover:text-[color:var(--ink)]"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Enter a different code</span>
        </Link>
      </div>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Pill>
            <FileQuestion size={14} aria-hidden="true" />
            <span>
              {test.questions.length} {test.questions.length === 1 ? "question" : "questions"}
            </span>
          </Pill>
          <Pill>
            <Clock size={14} aria-hidden="true" />
            <span>
              {test.settings.timeLimitMinutes !== null
                ? `${test.settings.timeLimitMinutes} min time limit`
                : "Untimed"}
            </span>
          </Pill>
          <Pill>
            <BookCheck size={14} aria-hidden="true" />
            <span>
              {test.settings.showExplanations
                ? "Explanations shown after submit"
                : "Score only after submit"}
            </span>
          </Pill>
          <Pill>
            <RotateCcw size={14} aria-hidden="true" />
            <span>{test.settings.allowRetake ? "Retakes allowed" : "Single attempt"}</span>
          </Pill>
        </div>

        <h1 className="mt-5 font-[Fraunces] text-2xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-3xl">
          {test.title}
        </h1>
        {test.description && (
          <p className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]">
            {test.description}
          </p>
        )}

        <div className="mt-6 rounded-xl bg-black/[0.03] p-4 text-xs leading-relaxed text-[color:var(--muted)] ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
          <p className="font-medium text-[color:var(--ink)]">Before you begin</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Answer all questions at your own pace and jump freely using the question grid.</li>
            <li>Your progress saves automatically in this browser if the page refreshes.</li>
            <li>
              {test.settings.timeLimitMinutes !== null
                ? `Once you start, the ${test.settings.timeLimitMinutes}-minute countdown cannot be paused and will auto-submit at 00:00.`
                : "There is no time limit. Click Submit Test whenever you are ready."}
            </li>
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {test.settings.requireStudentName && (
            <div>
              <label
                htmlFor="student-name-input"
                className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
              >
                Full name <span className="text-[color:var(--accent-2)]">*</span>
              </label>
              <input
                id="student-name-input"
                type="text"
                value={name}
                maxLength={80}
                onChange={(event) => {
                  setName(event.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder="Enter your full name"
                autoComplete="name"
                aria-required="true"
                aria-invalid={nameError ? "true" : "false"}
                aria-describedby={nameError ? "student-name-error" : undefined}
                className="mt-2 w-full rounded-xl bg-white/75 px-3.5 py-2.5 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] placeholder:text-[color:var(--muted)]/70 focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/5"
              />
              {nameError && (
                <p
                  id="student-name-error"
                  role="alert"
                  className="mt-2 text-xs font-medium text-[color:var(--accent-2)]"
                >
                  {nameError}
                </p>
              )}
            </div>
          )}

          <Button type="submit" className="w-full py-2.5">
            <Play size={16} aria-hidden="true" />
            <span>Start test</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
