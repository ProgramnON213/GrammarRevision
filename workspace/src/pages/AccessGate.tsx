import { useState, type FormEvent } from "react";
import { ArrowRight, KeyRound } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { navigateHash } from "@/hooks/useHashRoute";
import { buildTestHashPath, extractTokenFromInput } from "@/utils/testPackage";

export default function AccessGate() {
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = extractTokenFromInput(input);
    if (!token) {
      setError("Vui lòng nhập mã đề hợp lệ hoặc dán đúng đường dẫn bài thi từ giáo viên.");
      return;
    }
    setError(null);
    navigateHash(buildTestHashPath(token));
  }

  return (
    <div className="mx-auto flex min-h-[68vh] max-w-lg items-center justify-center">
      <Card className="w-full p-6 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-black/5 text-[color:var(--ink)] dark:bg-white/10">
          <KeyRound size={20} aria-hidden="true" />
        </div>

        <h1 className="mt-5 font-[Fraunces] text-2xl font-semibold tracking-tight text-[color:var(--ink)] sm:text-3xl">
          Mở bài kiểm tra
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Dán đường dẫn bài thi hoặc nhập mã đề do giáo viên cung cấp. Mỗi liên kết mở một bài
          kiểm tra riêng biệt.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="test-code-input"
              className="block text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]"
            >
              Đường dẫn hoặc mã đề
            </label>
            <input
              id="test-code-input"
              type="text"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                if (error) setError(null);
              }}
              placeholder="Dán liên kết hoặc nhập mã đề..."
              autoComplete="off"
              spellCheck={false}
              aria-invalid={error ? "true" : "false"}
              aria-describedby={error ? "test-code-error" : undefined}
              className="mt-2 w-full rounded-xl bg-white/75 px-3.5 py-2.5 text-sm text-[color:var(--ink)] ring-1 ring-[color:var(--border)] placeholder:text-[color:var(--muted)]/70 focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] dark:bg-white/5"
            />
            {error && (
              <p
                id="test-code-error"
                role="alert"
                className="mt-2 text-xs font-medium text-[color:var(--accent-2)]"
              >
                {error}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full py-2.5">
            <span>Mở bài thi</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
