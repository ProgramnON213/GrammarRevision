import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import type { TestSettings } from "@/types/test";
import { isValidTestToken } from "@/utils/testPackage";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type TestMetadataFormProps = {
  title: string;
  onTitleChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  token: string;
  onTokenChange: (value: string) => void;
  onRegenerateToken: () => void;
  shareBaseUrl: string;
  onShareBaseUrlChange: (value: string) => void;
  settings: TestSettings;
  onSettingsChange: (next: TestSettings) => void;
};

type BooleanSettingKey = keyof Omit<TestSettings, "timeLimitMinutes">;

const BOOLEAN_SETTINGS: Array<{
  key: BooleanSettingKey;
  label: string;
  helper: string;
}> = [
  {
    key: "shuffleQuestions",
    label: "Shuffle question order",
    helper: "Randomize question order per student attempt.",
  },
  {
    key: "shuffleOptions",
    label: "Shuffle answer choices",
    helper: "Randomize A–D option positions per question.",
  },
  {
    key: "showExplanations",
    label: "Show explanations after submit",
    helper: "Let students review correct answers and explanations on the scorecard.",
  },
  {
    key: "allowRetake",
    label: "Allow retakes",
    helper: "Show a Retake Test button after submission.",
  },
  {
    key: "requireStudentName",
    label: "Require student name",
    helper: "Ask students for their full name before starting the exam.",
  },
];

const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl bg-white/75 px-3.5 py-2 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] placeholder:text-[color:var(--muted)]/70 focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/5";

export default function TestMetadataForm({
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  token,
  onTokenChange,
  onRegenerateToken,
  shareBaseUrl,
  onShareBaseUrlChange,
  settings,
  onSettingsChange,
}: TestMetadataFormProps) {
  const trimmedToken = token.trim();
  const tokenValid = isValidTestToken(trimmedToken);
  const titleValid = title.trim().length > 0 && title.trim().length <= 160;
  const isTimed = settings.timeLimitMinutes !== null;
  const [minutesDraft, setMinutesDraft] = useState<string>(() =>
    settings.timeLimitMinutes !== null ? String(settings.timeLimitMinutes) : "15"
  );

  useEffect(() => {
    if (settings.timeLimitMinutes !== null) {
      setMinutesDraft(String(settings.timeLimitMinutes));
    }
  }, [settings.timeLimitMinutes]);

  function handleTimedToggle(checked: boolean) {
    if (checked) {
      setMinutesDraft("15");
    }
    onSettingsChange({
      ...settings,
      timeLimitMinutes: checked ? 15 : null,
    });
  }

  function handleMinutesChange(raw: string) {
    setMinutesDraft(raw);
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 300) return;
    if (parsed !== settings.timeLimitMinutes) {
      onSettingsChange({ ...settings, timeLimitMinutes: parsed });
    }
  }

  function handleMinutesBlur() {
    const parsed = Number.parseInt(minutesDraft, 10);
    const clamped = Number.isNaN(parsed) ? 15 : Math.min(300, Math.max(1, parsed));
    setMinutesDraft(String(clamped));
    if (clamped !== settings.timeLimitMinutes) {
      onSettingsChange({ ...settings, timeLimitMinutes: clamped });
    }
  }

  function handleToggle(key: BooleanSettingKey, checked: boolean) {
    onSettingsChange({ ...settings, [key]: checked });
  }

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-[Fraunces] text-lg font-semibold text-[color:var(--ink)]">
        1. Test details & rules
      </h2>
      <p className="mt-1 text-xs text-[color:var(--muted)]">
        Configure the student-facing title, unguessable access token, and Azota exam settings.
      </p>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label
            htmlFor="teacher-test-title"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Test title <span className="text-[color:var(--accent-2)]">*</span>
          </label>
          <input
            id="teacher-test-title"
            type="text"
            maxLength={160}
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="e.g., Unit 2 — Past Simple Diagnostic"
            aria-invalid={!titleValid}
            className={INPUT_CLASS}
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="teacher-test-description"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Description (optional)
          </label>
          <textarea
            id="teacher-test-description"
            rows={2}
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="Short instructions shown on the exam start screen."
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="teacher-test-token"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Test token <span className="text-[color:var(--accent-2)]">*</span>
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="teacher-test-token"
              type="text"
              value={token}
              onChange={(event) => onTokenChange(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={!tokenValid}
              aria-describedby="teacher-token-status"
              className="w-full rounded-xl bg-white/75 px-3.5 py-2 font-mono text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/5"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={onRegenerateToken}
              className="shrink-0 px-3 py-2"
              title="Generate a new unguessable token from the title"
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Regenerate</span>
            </Button>
          </div>
          <p
            id="teacher-token-status"
            className={cn(
              "mt-1.5 flex items-center gap-1.5 text-xs",
              tokenValid ? "text-emerald-700 dark:text-emerald-400" : "text-[color:var(--accent-2)]"
            )}
          >
            {tokenValid ? (
              <>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>Valid URL-safe token (4–64 chars).</span>
              </>
            ) : (
              <>
                <AlertCircle size={14} aria-hidden="true" />
                <span>Use 4–64 chars: start with letter/number, then letters, numbers, - or _.</span>
              </>
            )}
          </p>
        </div>

        <div>
          <label
            htmlFor="teacher-share-base-url"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Student base URL
          </label>
          <input
            id="teacher-share-base-url"
            type="url"
            value={shareBaseUrl}
            onChange={(event) => onShareBaseUrlChange(event.target.value)}
            placeholder="https://username.github.io/GrammarRevision/"
            spellCheck={false}
            className={INPUT_CLASS}
          />
          <p className="mt-1.5 text-xs text-[color:var(--muted)]">
            Saved in this browser. Paste your GitHub Pages URL to copy production student links.
          </p>
        </div>
      </div>

      <div className="mt-6 border-t border-[color:var(--border)] pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]">
          Exam rules
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-black/[0.03] px-3.5 py-3 ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[color:var(--ink)]">
            <input
              type="checkbox"
              checked={isTimed}
              onChange={(event) => handleTimedToggle(event.target.checked)}
              className="h-4 w-4 accent-[color:var(--accent)]"
            />
            <span>Enforce time limit</span>
          </label>

          {isTimed ? (
            <div className="flex items-center gap-2">
              <label htmlFor="teacher-time-limit" className="sr-only">
                Time limit in minutes
              </label>
              <input
                id="teacher-time-limit"
                type="number"
                min={1}
                max={300}
                value={minutesDraft}
                onChange={(event) => handleMinutesChange(event.target.value)}
                onBlur={handleMinutesBlur}
                className="w-20 rounded-lg bg-white/80 px-2.5 py-1 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/10"
              />
              <span className="text-xs text-[color:var(--muted)]">minutes (1–300)</span>
            </div>
          ) : (
            <span className="text-xs text-[color:var(--muted)]">Untimed (no countdown)</span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {BOOLEAN_SETTINGS.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-black/[0.02] p-3 ring-1 ring-[color:var(--border)] transition hover:bg-black/[0.04] dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
            >
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={(event) => handleToggle(item.key, event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-[color:var(--ink)]">
                  {item.label}
                </span>
                <span className="block text-xs text-[color:var(--muted)]">{item.helper}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
    </Card>
  );
}
