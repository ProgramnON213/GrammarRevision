import { useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, BookOpen, Play } from "lucide-react";
import type { LoadedTest } from "@/types/test";
import { getQuestionPoints } from "@/utils/questionValidation";
import { formatPoints, roundPoints } from "@/utils/examSession";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { RichContent } from "@/components/rich/RichContent";

type ExamIntroProps = {
  test: LoadedTest;
  initialStudentName: string;
  onStart: (studentName: string) => boolean;
};

export default function ExamIntro({ test, initialStudentName, onStart }: ExamIntroProps) {
  const [name, setName] = useState(initialStudentName);
  const [nameError, setNameError] = useState<string | null>(null);

  const { totalPoints, hasMoet4TrueFalse, distinctTypeCount } = useMemo(() => {
    let sum = 0;
    let hasMoet4 = false;
    const types = new Set<string>();
    for (const item of test.questions) {
      sum += getQuestionPoints(item.question);
      types.add(item.question.type);
      if (item.question.type === "true_false" && item.question.statements.length === 4) {
        hasMoet4 = true;
      }
    }
    return {
      totalPoints: roundPoints(sum),
      hasMoet4TrueFalse: hasMoet4,
      distinctTypeCount: types.size,
    };
  }, [test.questions]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const started = onStart(name);
    if (!started && test.settings.requireStudentName) {
      setNameError("Vui lòng nhập họ và tên trước khi bắt đầu làm bài.");
      return;
    }
    setNameError(null);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4">
        <a
          href="#/"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-1 text-xs font-medium text-[color:var(--muted)] transition hover:text-[color:var(--ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Nhập mã đề khác</span>
        </a>
      </div>

      <Card className="p-6 sm:p-8">
        {test.subject && (
          <div className="mb-3">
            <Pill tone="accent" className="font-semibold">
              <BookOpen size={13} aria-hidden="true" />
              <span>{test.subject}</span>
            </Pill>
          </div>
        )}

        <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-3xl">
          {test.title}
        </h1>
        {test.description && (
          <RichContent
            content={test.description}
            className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]"
          />
        )}

        <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-3">
            <dt className="text-xs text-[color:var(--muted)]">Số câu hỏi</dt>
            <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-[color:var(--ink)]">
              {test.questions.length} câu
            </dd>
            <dd className="mt-0.5 text-xs text-[color:var(--muted)]">
              {distinctTypeCount} dạng câu hỏi
            </dd>
          </div>

          <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-3">
            <dt className="text-xs text-[color:var(--muted)]">Tổng điểm</dt>
            <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-[color:var(--ink)]">
              {formatPoints(totalPoints)} điểm
            </dd>
            <dd className="mt-0.5 text-xs text-[color:var(--muted)]">
              {hasMoet4TrueFalse ? "Chuẩn MOET 2025" : "Chấm điểm tự động"}
            </dd>
          </div>

          <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-3">
            <dt className="text-xs text-[color:var(--muted)]">Thời gian</dt>
            <dd className="mt-1 font-mono text-sm font-bold tabular-nums text-[color:var(--ink)]">
              {test.settings.timeLimitMinutes !== null
                ? `${test.settings.timeLimitMinutes} phút`
                : "Không giới hạn"}
            </dd>
            <dd className="mt-0.5 text-xs text-[color:var(--muted)]">
              {test.settings.timeLimitMinutes !== null
                ? "Tự động nộp khi hết"
                : "Nộp bài thủ công"}
            </dd>
          </div>

          <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-3">
            <dt className="text-xs text-[color:var(--muted)]">Chế độ xem lại</dt>
            <dd className="mt-1 text-sm font-bold text-[color:var(--ink)]">
              {test.settings.showExplanations ? "Có lời giải" : "Chỉ xem điểm"}
            </dd>
            <dd className="mt-0.5 text-xs text-[color:var(--muted)]">
              {test.settings.allowRetake ? "Cho phép làm lại" : "Chỉ làm 1 lần"}
            </dd>
          </div>
        </dl>

        <div className="mt-5 rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-4 text-xs leading-relaxed text-[color:var(--muted)]">
          <p className="font-semibold text-[color:var(--ink)]">Lưu ý trước khi làm bài</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Bạn có thể chuyển đổi tự do giữa các câu hỏi bằng bảng danh sách câu hỏi.</li>
            <li>Bài làm được tự động lưu tạm trên trình duyệt nếu trang bị tải lại.</li>
            <li>
              {test.settings.timeLimitMinutes !== null
                ? `Khi bắt đầu, đồng hồ đếm ngược ${test.settings.timeLimitMinutes} phút sẽ chạy liên tục và tự động nộp bài khi về 00:00.`
                : "Bài thi không giới hạn thời gian. Nhấn Nộp bài khi bạn đã hoàn tất."}
            </li>
            {hasMoet4TrueFalse && (
              <li>
                Câu Đúng / Sai tính điểm lũy tiến theo chuẩn Bộ GD&amp;ĐT 2025 (đúng 1 ý: 10%, 2 ý:
                25%, 3 ý: 50%, 4 ý: 100%).
              </li>
            )}
          </ul>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {test.settings.requireStudentName && (
            <div>
              <label
                htmlFor="student-name-input"
                className="block text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]"
              >
                Họ và tên <span className="text-[color:var(--bad)]">*</span>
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
                placeholder="Nhập họ và tên của bạn"
                autoComplete="name"
                aria-required="true"
                aria-invalid={nameError ? "true" : "false"}
                aria-describedby={nameError ? "student-name-error" : undefined}
                className="mt-2 min-h-[44px] w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--card)] px-3.5 py-2.5 text-sm text-[color:var(--ink)] placeholder:text-[color:var(--muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--focus-ring)] focus:ring-offset-2 focus:ring-offset-[color:var(--card)]"
              />
              {nameError && (
                <p
                  id="student-name-error"
                  role="alert"
                  className="mt-2 text-xs font-medium text-[color:var(--bad)]"
                >
                  {nameError}
                </p>
              )}
            </div>
          )}

          <Button type="submit" className="min-h-[44px] w-full py-2.5">
            <Play size={16} aria-hidden="true" />
            <span>Bắt đầu làm bài</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
