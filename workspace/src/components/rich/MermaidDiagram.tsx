import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { renderMermaidSvg } from "@/utils/mermaidRenderer";

export type MermaidDiagramProps = {
  code: string;
  className?: string;
};

type DiagramState =
  | { status: "loading" }
  | { status: "ready"; svg: string }
  | { status: "error"; message: string };

function readIsDark(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

export function MermaidDiagram({ code, className }: MermaidDiagramProps) {
  const reactId = useId();
  const renderCounterRef = useRef(0);
  const [isDark, setIsDark] = useState<boolean>(readIsDark);
  const [state, setState] = useState<DiagramState>({ status: "loading" });

  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains("dark"));
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    renderCounterRef.current += 1;
    const safePrefix = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
    const diagramId = `rc-mmd-${safePrefix}-${renderCounterRef.current}`;

    setState({ status: "loading" });

    void renderMermaidSvg(code, { id: diagramId, isDark }).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setState({ status: "ready", svg: result.svg });
      } else {
        setState({ status: "error", message: result.error });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [code, isDark, reactId]);

  if (state.status === "loading") {
    return (
      <div
        role="status"
        className={cn(
          "rc-mermaid-wrap rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--muted)]",
          className
        )}
      >
        Đang tải sơ đồ...
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div
        role="alert"
        className={cn(
          "rc-mermaid-wrap rounded-lg border border-[var(--accent-2)]/40 bg-[var(--accent-2)]/5 p-3 text-sm",
          className
        )}
      >
        <p className="font-medium text-[var(--accent-2)]">
          Không thể hiển thị sơ đồ Mermaid
        </p>
        <pre className="mt-2 overflow-x-auto rounded border border-[var(--border)] p-2 text-xs text-[var(--ink)]">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <div
      className={cn("rc-mermaid-wrap", className)}
      dangerouslySetInnerHTML={{ __html: state.svg }}
    />
  );
}
