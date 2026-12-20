import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Award,
  BookCheck,
  BookOpen,
  Clock,
  FileQuestion,
  Play,
  RotateCcw,
} from "lucide-react";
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

  const { totalPoints, hasMoet4TrueFalse } = useMemo(() => {
    let sum = 0;
    let hasMoet4 = false;
    for (const item of test.questions) {
      sum += getQuestionPoints(item.question);
      if (item.question.type === "true_false" && item.question.statements.length === 4) {
        hasMoet4 = true;
      }
    }
    return { totalPoints: roundPoints(sum), hasMoet4TrueFalse: hasMoet4 };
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
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[color:var(--muted)] transition hover:text-[color:var(--ink)]"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Nhập mã đề khác</span>
        </a>
      </div>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          {test.subject && (
            <Pill className="font-medium text-[color:var(--ink)]">
              <BookOpen size={14} aria-hidden="true" />
              <span>{test.subject}</span>
            </Pill>
          )}
          <Pill>
            <FileQuestion size={14} aria-hidden="true" />
            <span>{test.questions.length} câu hỏi</span>
          </Pill>
          <Pill>
            <Award size={14} aria-hidden="true" />
            <span>Tổng {formatPoints(totalPoints)} điểm</span>
          </Pill>
          <Pill>
            <Clock size={14} aria-hidden="true" />
            <span>
              {test.settings.timeLimitMinutes !== null
                ? `${test.settings.timeLimitMinutes} phút`
                : "Không giới hạn thời gian"}
            </span>
          </Pill>
          <Pill>
            <BookCheck size={14} aria-hidden="true" />
            <span>
              {test.settings.showExplanations
                ? "Xem đáp án & lời giải sau khi nộp"
                : "Chỉ xem điểm sau khi nộp"}
            </span>
          </Pill>
          <Pill>
            <RotateCcw size={14} aria-hidden="true" />
            <span>{test.settings.allowRetake ? "Cho phép làm lại" : "Chỉ làm 1 lần"}</span>
          </Pill>
        </div>

        <h1 className="mt-5 font-[Fraunces] text-2xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-3xl">
          {test.title}
        </h1>
        {test.description && (
          <RichContent
            content={test.description}
            className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]"
          />
        )}

        <div className="mt-6 rounded-xl bg-black/[0.03] p-4 text-xs leading-relaxed text-[color:var(--muted)] ring-1 ring-[color:var(--border)] dark:bg-white/[0.04]">
          <p className="font-medium text-[color:var(--ink)]">Lưu ý trước khi làm bài</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>
              Bạn có thể chuyển đổi tự do giữa các câu hỏi bằng bảng danh sách câu hỏi bên cạnh.
            </li>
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
                className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
              >
                Họ và tên <span className="text-[color:var(--accent-2)]">*</span>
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
            <span>Bắt đầu làm bài</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
