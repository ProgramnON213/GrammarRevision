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
  subject: string;
  onSubjectChange: (value: string) => void;
  subjectSuggestions: readonly string[];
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
    label: "Trộn thứ tự câu hỏi",
    helper: "Xáo trộn thứ tự các câu hỏi cho mỗi lượt làm bài của học sinh.",
  },
  {
    key: "shuffleOptions",
    label: "Trộn thứ tự đáp án",
    helper:
      "Áp dụng cho trắc nghiệm 1 đáp án và chọn nhiều đáp án; câu Đúng / Sai giữ nguyên ý a, b, c, d.",
  },
  {
    key: "showExplanations",
    label: "Hiển thị đáp án & lời giải sau khi nộp",
    helper: "Cho phép học sinh xem đáp án đúng và giải thích chi tiết trên phiếu điểm.",
  },
  {
    key: "allowRetake",
    label: "Cho phép làm lại",
    helper: "Hiển thị nút Làm lại bài sau khi nộp.",
  },
  {
    key: "requireStudentName",
    label: "Yêu cầu nhập họ và tên",
    helper: "Bắt buộc học sinh nhập họ tên trước khi bắt đầu làm bài.",
  },
];

const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--card)] px-3.5 py-2 text-sm text-[color:var(--ink)] placeholder:text-[color:var(--muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--focus-ring)]";

export default function TestMetadataForm({
  title,
  onTitleChange,
  subject,
  onSubjectChange,
  subjectSuggestions,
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
      <h2 className="text-lg font-semibold tracking-tight text-[color:var(--ink)]">
        1. Thông tin &amp; quy định đề thi
      </h2>
      <p className="mt-1 text-xs text-[color:var(--muted)]">
        Thiết lập tên đề, môn học, mã truy cập khó đoán và các quy định làm bài kiểu Azota.
      </p>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label
            htmlFor="teacher-test-title"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Tên đề thi <span className="text-[color:var(--bad)]">*</span>
          </label>
          <input
            id="teacher-test-title"
            type="text"
            maxLength={160}
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="VD: Kiểm tra giữa kỳ 1 — Hàm số & Hóa vô cơ"
            aria-invalid={!titleValid}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="teacher-test-subject"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Môn học (tùy chọn)
          </label>
          <input
            id="teacher-test-subject"
            type="text"
            list="teacher-subject-suggestions"
            maxLength={80}
            value={subject}
            onChange={(event) => onSubjectChange(event.target.value)}
            placeholder="VD: Toán, Hóa học, Tiếng Anh, Tổng hợp..."
            className={INPUT_CLASS}
          />
          <datalist id="teacher-subject-suggestions">
            {subjectSuggestions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="teacher-test-description"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Mô tả / hướng dẫn (tùy chọn)
          </label>
          <textarea
            id="teacher-test-description"
            rows={2}
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="Hướng dẫn ngắn hiển thị ở màn hình bắt đầu (hỗ trợ Markdown & LaTeX)."
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="teacher-test-token"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Mã đề (token) <span className="text-[color:var(--bad)]">*</span>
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
              className="w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--card)] px-3.5 py-2 font-mono text-sm text-[color:var(--ink)] placeholder:text-[color:var(--muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--focus-ring)]"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={onRegenerateToken}
              className="shrink-0 px-3 py-2"
              title="Tạo mã đề ngẫu nhiên mới từ tên đề thi"
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Tạo mã mới</span>
            </Button>
          </div>
          <p
            id="teacher-token-status"
            className={cn(
              "mt-1.5 flex items-center gap-1.5 text-xs font-medium",
              tokenValid ? "text-[color:var(--ok)]" : "text-[color:var(--bad)]"
            )}
          >
            {tokenValid ? (
              <>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>Mã hợp lệ (4–64 ký tự, an toàn cho URL).</span>
              </>
            ) : (
              <>
                <AlertCircle size={14} aria-hidden="true" />
                <span>Dùng 4–64 ký tự: bắt đầu bằng chữ/số, gồm chữ cái, số, dấu - hoặc _.</span>
              </>
            )}
          </p>
        </div>

        <div>
          <label
            htmlFor="teacher-share-base-url"
            className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
          >
            Đường dẫn gốc gửi học sinh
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
            Tự động lưu trên trình duyệt này. Dán URL GitHub Pages để sao chép link chia sẻ trực
            tiếp.
          </p>
        </div>
      </div>

      <div className="mt-6 border-t border-[color:var(--border)] pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]">
          Quy định làm bài
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] px-3.5 py-3">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[color:var(--ink)]">
            <input
              type="checkbox"
              checked={isTimed}
              onChange={(event) => handleTimedToggle(event.target.checked)}
              className="h-4 w-4 accent-[color:var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]"
            />
            <span>Giới hạn thời gian</span>
          </label>

          {isTimed ? (
            <div className="flex items-center gap-2">
              <label htmlFor="teacher-time-limit" className="sr-only">
                Thời gian làm bài (phút)
              </label>
              <input
                id="teacher-time-limit"
                type="number"
                min={1}
                max={300}
                value={minutesDraft}
                onChange={(event) => handleMinutesChange(event.target.value)}
                onBlur={handleMinutesBlur}
                className="w-20 rounded-lg border border-[color:var(--border)] bg-[color:var(--card)] px-2.5 py-1 font-mono text-sm tabular-nums text-[color:var(--ink)] focus:outline-none focus:ring-2 focus:ring-[color:var(--focus-ring)]"
              />
              <span className="text-xs text-[color:var(--muted)]">phút (1–300)</span>
            </div>
          ) : (
            <span className="text-xs text-[color:var(--muted)]">
              Không giới hạn thời gian (không đếm ngược)
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {BOOLEAN_SETTINGS.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-3 transition-colors hover:border-[color:var(--accent-border)]"
            >
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={(event) => handleToggle(item.key, event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]"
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
