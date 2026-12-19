import { sanitizeRichHtml } from "@/utils/richContent";

export type MermaidInitConfig = {
  startOnLoad: false;
  securityLevel: "strict";
  theme: "default" | "dark";
};

export type MermaidApi = {
  initialize: (config: MermaidInitConfig) => void;
  render: (id: string, text: string) => Promise<{ svg: string }>;
};

export type MermaidRenderResult =
  | { ok: true; svg: string }
  | { ok: false; error: string };

let mermaidLoaderPromise: Promise<MermaidApi> | null = null;
let renderQueue: Promise<void> = Promise.resolve();

async function defaultLoadMermaid(): Promise<MermaidApi> {
  if (!mermaidLoaderPromise) {
    mermaidLoaderPromise = import("mermaid")
      .then((mod) => mod.default as unknown as MermaidApi)
      .catch((err) => {
        mermaidLoaderPromise = null;
        throw err;
      });
  }
  return mermaidLoaderPromise;
}

export function renderMermaidSvg(
  code: string,
  options: {
    id: string;
    isDark: boolean;
    loadMermaid?: () => Promise<MermaidApi>;
  }
): Promise<MermaidRenderResult> {
  const run = async (): Promise<MermaidRenderResult> => {
    try {
      const loader = options.loadMermaid ?? defaultLoadMermaid;
      const mermaid = await loader();
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: options.isDark ? "dark" : "default",
      });
      const { svg } = await mermaid.render(options.id, code);
      const sanitized = sanitizeRichHtml(svg);
      if (!sanitized.trim()) {
        return { ok: false, error: "Empty Mermaid SVG output" };
      }
      return { ok: true, svg: sanitized };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  };

  const task = renderQueue.then(run, run);
  renderQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}
