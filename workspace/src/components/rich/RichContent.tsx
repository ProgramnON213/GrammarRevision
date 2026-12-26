import { useMemo } from "react";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils";
import { parseRichContent } from "@/utils/richContent";
import { MermaidDiagram } from "./MermaidDiagram";

export type RichContentProps = {
  content: string;
  inline?: boolean;
  className?: string;
};

const BLOCK_HTML_RE = /<(?:p|div|table|ul|ol|pre|blockquote|h[1-6]|hr)\b/i;

export function RichContent({ content, inline = false, className }: RichContentProps) {
  const segments = useMemo(() => parseRichContent(content, { inline }), [content, inline]);

  if (segments.length === 0) {
    return (
      <span
        className={cn("rich-content", inline && "rich-content-inline", className)}
        aria-hidden="true"
      />
    );
  }

  if (
    inline &&
    segments.length === 1 &&
    segments[0].kind === "html" &&
    !BLOCK_HTML_RE.test(segments[0].html)
  ) {
    return (
      <span
        className={cn("rich-content rich-content-inline", className)}
        dangerouslySetInnerHTML={{ __html: segments[0].html }}
      />
    );
  }

  return (
    <div className={cn("rich-content", className)}>
      {segments.map((segment, index) =>
        segment.kind === "mermaid" ? (
          <MermaidDiagram key={`mmd-${index}`} code={segment.code} />
        ) : (
          <div
            key={`html-${index}`}
            dangerouslySetInnerHTML={{ __html: segment.html }}
          />
        )
      )}
    </div>
  );
}
