import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Save,
} from "lucide-react";
import type { ParsedQuestion, QuestionId } from "@/types/grammar";
import type { TestSettings } from "@/types/test";
import { loadTeacherQuestionBank } from "@/utils/teacherBank";
import {
  buildValidatedTestDefinition,
  generateTestToken,
  serializeTestDefinition,
  summarizeSelectedQuestions,
} from "@/utils/teacherBuilder";
import { formatPoints } from "@/utils/examSession";
import {
  buildShareableTestUrl,
  buildTestHashPath,
  DEFAULT_TEST_SETTINGS,
  isValidTestToken,
} from "@/utils/testPackage";
import TestMetadataForm from "@/components/teacher/TestMetadataForm";
import QuestionPicker from "@/components/teacher/QuestionPicker";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Pill from "@/components/ui/Pill";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { cn } from "@/lib/utils";

const BASE_URL_STORAGE_KEY = "azota-teacher-base-url-v1";

function loadInitialBaseUrl(): string {
  const fallback =
    typeof window !== "undefined" ? window.location.href.split("#")[0] : "";
  try {
    const saved = window.localStorage.getItem(BASE_URL_STORAGE_KEY);
    return saved && saved.trim().length > 0 ? saved : fallback;
  } catch {
    return fallback;
  }
}

function getReadinessLabel(flags: {
  validationOk: boolean;
  titleValid: boolean;
  tokenValid: boolean;
  hasQuestions: boolean;
}): string {
  if (flags.validationOk) return "Sẵn sàng xuất bản";
  if (!flags.titleValid) return "Thiếu tên đề thi";
  if (!flags.tokenValid) return "Mã đề chưa hợp lệ";
  if (!flags.hasQuestions) return "Cần chọn ít nhất 1 câu";
  return "Kiểm tra lại thông tin đề";
}

type SaveStatus =
  | { state: "idle" }
  | { state: "saving" }
  | { state: "saved"; token: string; filePath: string }
  | { state: "error"; message: string };

export default function TeacherBuilder() {
  const bank = useMemo(() => loadTeacherQuestionBank(), []);

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [token, setToken] = useState(() => generateTestToken());
  const [shareBaseUrl, setShareBaseUrl] = useState(loadInitialBaseUrl);
  const [settings, setSettings] = useState<TestSettings>(() => ({
    ...DEFAULT_TEST_SETTINGS,
  }));
  const [selectedQuestions, setSelectedQuestions] = useState<ParsedQuestion[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ state: "idle" });
  const { copied: copiedLink, copy: copyShareUrl } = useCopyFeedback();

  const { subjectSuggestions, bankSubjectCount } = useMemo(() => {
    const set = new Set<string>();
    for (const item of bank.questions) {
      const subj = item.question.subject?.trim();
      if (subj) set.add(subj);
    }
    const sorted = Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
    if (!set.has("Tổng hợp")) sorted.push("Tổng hợp");
    return { subjectSuggestions: sorted, bankSubjectCount: set.size };
  }, [bank.questions]);

  const summary = useMemo(
    () => summarizeSelectedQuestions(selectedQuestions),
    [selectedQuestions]
  );

  const trimmedToken = token.trim();
  const tokenValid = isValidTestToken(trimmedToken);
  const titleValid = title.trim().length > 0 && title.trim().length <= 160;
  const hasQuestions = selectedQuestions.length > 0;

  const validation = useMemo(
    () =>
      buildValidatedTestDefinition({
        token,
        title,
        subject,
        description,
        createdAt: "2026-01-01T00:00:00.000Z",
        settings,
        questions: selectedQuestions,
      }),
    [token, title, subject, description, settings, selectedQuestions]
  );

  const shareUrl = useMemo(() => {
    if (!tokenValid) return "";
    return buildShareableTestUrl(trimmedToken, shareBaseUrl.trim() || undefined);
  }, [tokenValid, trimmedToken, shareBaseUrl]);

  function markDirty() {
    setSaveStatus((prev) => (prev.state === "idle" ? prev : { state: "idle" }));
  }

  function handleShareBaseUrlChange(next: string) {
    setShareBaseUrl(next);
    try {
      window.localStorage.setItem(BASE_URL_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  function handleRegenerateToken() {
    setToken(generateTestToken(title.trim() || undefined));
    markDirty();
  }

  function handleToggleQuestion(item: ParsedQuestion) {
    setSelectedQuestions((prev) => {
      const exists = prev.some((q) => q.id === item.id);
      return exists ? prev.filter((q) => q.id !== item.id) : [...prev, item];
    });
    markDirty();
  }

  function handleAddQuestions(items: readonly ParsedQuestion[]) {
    setSelectedQuestions((prev) => {
      const seen = new Set(prev.map((q) => q.id));
      const next = [...prev];
      for (const item of items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        next.push(item);
      }
      return next;
    });
    markDirty();
  }

  function handleRemoveQuestion(id: QuestionId) {
    setSelectedQuestions((prev) => prev.filter((q) => q.id !== id));
    markDirty();
  }

  function handleMoveQuestion(index: number, direction: -1 | 1) {
    setSelectedQuestions((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
    markDirty();
  }

  function handleClearSelected() {
    setSelectedQuestions([]);
    markDirty();
  }

  function buildExportPayload() {
    return buildValidatedTestDefinition({
      token,
      title,
      subject,
      description,
      createdAt: new Date().toISOString(),
      settings,
      questions: selectedQuestions,
    });
  }

  async function handleSaveToPublic() {
    const built = buildExportPayload();
    if (!("definition" in built)) {
      setSaveStatus({ state: "error", message: built.message });
      return;
    }

    setSaveStatus({ state: "saving" });
    try {
      const response = await fetch("/__dev/save-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: built.definition.token,
          content: serializeTestDefinition(built.definition),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        token?: string;
        filePath?: string;
        message?: string;
      };
      if (!response.ok || !data.ok) {
        setSaveStatus({
          state: "error",
          message: data.message ?? `Lưu thất bại (HTTP ${response.status}).`,
        });
        return;
      }
      setSaveStatus({
        state: "saved",
        token: data.token ?? built.definition.token,
        filePath: data.filePath ?? `workspace/public/tests/${built.definition.token}.json`,
      });
    } catch {
      setSaveStatus({
        state: "error",
        message:
          "Không thể kết nối điểm lưu cục bộ. Hãy đảm bảo máy chủ Vite dev đang chạy.",
      });
    }
  }

  function handleDownloadJson() {
    const built = buildExportPayload();
    if (!("definition" in built)) return;
    const json = serializeTestDefinition(built.definition);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${built.definition.token}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleCopyShareUrl() {
    void copyShareUrl(shareUrl);
  }

  const savedForCurrentToken =
    saveStatus.state === "saved" && saveStatus.token === trimmedToken;

  const readinessLabel = getReadinessLabel({
    validationOk: validation.ok,
    titleValid,
    tokenValid,
    hasQuestions,
  });

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="accent">Chỉ chạy cục bộ (Dev)</Pill>
            <Pill className="tabular-nums">
              {bank.sources.length} bộ câu hỏi · {bank.questions.length} câu
            </Pill>
            {bankSubjectCount > 0 && (
              <Pill className="tabular-nums">{bankSubjectCount} môn học</Pill>
            )}
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-3xl">
            Soạn Đề Thi (Giáo viên)
          </h1>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            Tạo đề thi đa môn, đa dạng câu hỏi từ{" "}
            <code className="font-mono">exercise/**/*.json</code>, lưu trực tiếp vào{" "}
            <code className="font-mono">workspace/public/tests/</code> và xem trước ngay.
          </p>
        </div>

        <a
          href="#/"
          className="rounded text-xs font-medium text-[color:var(--muted)] underline-offset-4 hover:text-[color:var(--ink)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)]"
        >
          Về cổng học sinh
        </a>
      </div>

      {bank.issues.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[color:var(--warn-border)] bg-[color:var(--warn-soft)] p-4 text-xs text-[color:var(--warn)]"
        >
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">
              Phát hiện {bank.issues.length} lỗi khi đọc ngân hàng câu hỏi cục bộ
            </p>
            <p className="mt-1 opacity-90">
              Các câu hỏi hợp lệ vẫn được tải bình thường. Hãy kiểm tra và sửa các mục lỗi trong{" "}
              <code className="font-mono">exercise/**/*.json</code>.
            </p>
          </div>
        </div>
      )}

      <TestMetadataForm
        title={title}
        onTitleChange={(next) => {
          setTitle(next);
          markDirty();
        }}
        subject={subject}
        onSubjectChange={(next) => {
          setSubject(next);
          markDirty();
        }}
        subjectSuggestions={subjectSuggestions}
        description={description}
        onDescriptionChange={(next) => {
          setDescription(next);
          markDirty();
        }}
        token={token}
        onTokenChange={(next) => {
          setToken(next);
          markDirty();
        }}
        onRegenerateToken={handleRegenerateToken}
        shareBaseUrl={shareBaseUrl}
        onShareBaseUrlChange={handleShareBaseUrlChange}
        settings={settings}
        onSettingsChange={(next) => {
          setSettings(next);
          markDirty();
        }}
      />

      <QuestionPicker
        bankQuestions={bank.questions}
        selectedQuestions={selectedQuestions}
        onToggleQuestion={handleToggleQuestion}
        onAddQuestions={handleAddQuestions}
        onRemoveQuestion={handleRemoveQuestion}
        onMoveQuestion={handleMoveQuestion}
        onClearSelected={handleClearSelected}
      />

      {/* Step 3: Readiness & Share */}
      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight text-[color:var(--ink)]">
          3. Lưu, xem trước &amp; chia sẻ
        </h2>

        <ul className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
          {[
            { ok: titleValid, label: "Đã nhập tên đề thi (1–160 ký tự)" },
            { ok: tokenValid, label: "Mã đề hợp lệ (khó đoán)" },
            {
              ok: hasQuestions && validation.ok,
              label: hasQuestions
                ? `Đã chọn ${summary.totalQuestions} câu · Tổng ${formatPoints(summary.totalPoints)} điểm`
                : "Chọn ít nhất 1 câu hỏi",
            },
          ].map((item) => (
            <li
              key={item.label}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2",
                item.ok
                  ? "border-[color:var(--ok-border)] bg-[color:var(--ok-soft)] text-[color:var(--ok)]"
                  : "border-[color:var(--border)] bg-[color:var(--subtle)] text-[color:var(--muted)]"
              )}
            >
              <CheckCircle2 size={15} aria-hidden="true" className="shrink-0" />
              <span className="tabular-nums">{item.label}</span>
            </li>
          ))}
        </ul>

        {"message" in validation && hasQuestions && titleValid && tokenValid && (
          <p role="alert" className="mt-3 text-xs font-medium text-[color:var(--bad)]">
            {validation.message}
          </p>
        )}

        <div className="mt-5 rounded-xl border border-[color:var(--border)] bg-[color:var(--subtle)] p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[color:var(--muted)]">
            Liên kết gửi học sinh
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all font-mono text-xs text-[color:var(--ink)]">
              {shareUrl || "Nhập mã đề hợp lệ để tạo liên kết"}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopyShareUrl}
              disabled={!shareUrl}
              className="shrink-0"
            >
              {copiedLink ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{copiedLink ? "Đã sao chép!" : "Sao chép liên kết"}</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Sticky Bottom Publish Dock */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-[color:var(--border)] bg-[color:var(--card)] px-4 py-3 shadow-[var(--shadow)] sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-semibold tabular-nums text-[color:var(--ink)]">
                Đã chọn: {summary.totalQuestions} câu · {formatPoints(summary.totalPoints)} điểm
              </span>
              <Pill tone={validation.ok ? "ok" : "warn"}>{readinessLabel}</Pill>
            </div>

            {savedForCurrentToken && (
              <p
                role="status"
                className="flex items-center gap-1.5 text-xs font-medium text-[color:var(--ok)]"
              >
                <CheckCircle2 size={14} aria-hidden="true" className="shrink-0" />
                <span>
                  Đã lưu vào <code className="font-mono">{saveStatus.filePath}</code>
                </span>
              </p>
            )}

            {saveStatus.state === "error" && (
              <p role="alert" className="text-xs font-medium text-[color:var(--bad)]">
                {saveStatus.message}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleDownloadJson}
              disabled={!validation.ok}
              title={tokenValid ? `Tải xuống ${trimmedToken}.json` : "Tải JSON"}
            >
              <Download size={14} aria-hidden="true" />
              <span>Tải JSON</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleSaveToPublic}
              disabled={!validation.ok || saveStatus.state === "saving"}
            >
              <Save size={14} aria-hidden="true" />
              <span>
                {saveStatus.state === "saving" ? "Đang lưu..." : "Lưu vào public/tests/"}
              </span>
            </Button>

            {savedForCurrentToken && (
              <a
                href={`#${buildTestHashPath(saveStatus.token)}`}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[color:var(--accent-border)] bg-[color:var(--accent-soft)] px-3 py-1.5 text-xs font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--paper)]"
                )}
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Mở xem trước</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
