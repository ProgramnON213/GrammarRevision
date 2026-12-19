// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  hasMermaidBlock,
  isSafeMediaUrl,
  parseRichContent,
  sanitizeRichHtml,
} from "./richContent";

describe("isSafeMediaUrl", () => {
  it("allows relative paths, http/https, and safe raster data URLs", () => {
    expect(isSafeMediaUrl("./tests/assets/triangle.png")).toBe(true);
    expect(isSafeMediaUrl("tests/assets/circuit.webp")).toBe(true);
    expect(isSafeMediaUrl("https://example.com/diagram.png")).toBe(true);
    expect(isSafeMediaUrl("http://example.com/photo.jpg")).toBe(true);
    expect(isSafeMediaUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isSafeMediaUrl("data:image/jpeg;base64,/9j/4AAQ")).toBe(true);
    expect(isSafeMediaUrl("data:image/gif;base64,R0lGODlh")).toBe(true);
    expect(isSafeMediaUrl("data:image/webp;base64,UklGR")).toBe(true);
  });

  it("rejects javascript, vbscript, protocol-relative, html, and svg data URLs", () => {
    expect(isSafeMediaUrl("")).toBe(false);
    expect(isSafeMediaUrl("   ")).toBe(false);
    expect(isSafeMediaUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMediaUrl("  JaVaScRiPt:alert(1)")).toBe(false);
    expect(isSafeMediaUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeMediaUrl("//evil.example/img.png")).toBe(false);
    expect(isSafeMediaUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeMediaUrl("data:image/svg+xml;base64,PHN2Zy8+")).toBe(false);
    expect(isSafeMediaUrl("data:image/svg+xml,<svg onload=alert(1)>")).toBe(false);
  });
});

describe("hasMermaidBlock", () => {
  it("detects fenced mermaid blocks", () => {
    expect(hasMermaidBlock("```mermaid\ngraph TD\nA-->B\n```")).toBe(true);
    expect(hasMermaidBlock("Text\n\n```mermaid\r\nsequenceDiagram\r\nA->>B: Hi\r\n```")).toBe(
      true
    );
  });

  it("ignores inline mentions of mermaid", () => {
    expect(hasMermaidBlock("Use `mermaid` syntax here")).toBe(false);
    expect(hasMermaidBlock("Plain text question")).toBe(false);
  });
});

describe("parseRichContent — text and inline mode", () => {
  it("returns an empty array for empty or whitespace-only input", () => {
    expect(parseRichContent("")).toEqual([]);
    expect(parseRichContent("   \n\t  ")).toEqual([]);
  });

  it("omits outer <p> wrapper in inline mode for simple single-line content", () => {
    const segments = parseRichContent("Đáp án **$x = 2$**", { inline: true });
    expect(segments).toHaveLength(1);
    expect(segments[0].kind).toBe("html");
    if (segments[0].kind === "html") {
      expect(segments[0].html).not.toContain("<p>");
      expect(segments[0].html).toContain("<strong>");
      expect(segments[0].html).toContain("katex");
    }
  });

  it("gracefully renders block constructs even when inline is requested", () => {
    const md = "| $x$ | $y$ |\n|---|---|\n| 1 | 2 |";
    const segments = parseRichContent(md, { inline: true });
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).toContain('<div class="rc-table-wrap">');
      expect(segments[0].html).toContain("<table>");
    }
  });
});

describe("parseRichContent — LaTeX and mhchem chemistry", () => {
  it("renders inline $...$ and \\(...\\) without display wrapper", () => {
    const segments = parseRichContent("Cho $x^2 + 1 = 0$ và \\(y = 2x\\).");
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).toContain("katex");
      expect(segments[0].html).not.toContain("katex-display");
    }
  });

  it("renders display $$...$$ and \\[...\\] with katex-display and preserves fractions/roots", () => {
    const segments = parseRichContent(
      "Tính:\n\n$$\\frac{\\sqrt{x^2 + 1}}{2}$$\n\n\\[\\int_0^1 x\\,dx = \\frac{1}{2}\\]"
    );
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).toContain("katex-display");
      expect(segments[0].html).toContain("<mfrac>");
      expect(segments[0].html).toContain("<msqrt>");
    }
  });

  it("prevents Markdown from mangling underscores and asterisks inside math", () => {
    const segments = parseRichContent("Tổng $a_1 + a_2 + a*b*c$ luôn dương.");
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).not.toContain("<em>");
      expect(segments[0].html).toContain("katex");
    }
  });

  it("renders mhchem chemistry equations \\ce{...} and units \\pu{...}", () => {
    const segments = parseRichContent(
      "Phản ứng $\\ce{2H2 + O2 -> 2H2O}$ với gia tốc $\\pu{9.8 m/s^2}$."
    );
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).toContain("katex");
      expect(segments[0].html).not.toContain("katex-error");
      expect(segments[0].html).toContain("H");
      expect(segments[0].html).toContain("O");
    }
  });

  it("preserves escaped dollar signs and currency text without triggering math", () => {
    const segments = parseRichContent("Giá là \\$100, hoặc $5 và $10 cho mỗi quyển.");
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).not.toContain("katex");
      expect(segments[0].html).toContain("$100");
      expect(segments[0].html).toContain("$5");
      expect(segments[0].html).toContain("$10");
    }
  });

  it("does not parse LaTeX inside inline code or fenced code blocks", () => {
    const segments = parseRichContent("Dùng `$x^2$` hoặc:\n\n```bash\necho $HOME $USER\n```");
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).not.toContain("katex");
      expect(segments[0].html).toContain("<code>$x^2$</code>");
      expect(segments[0].html).toContain("$HOME $USER");
    }
  });

  it("never throws on malformed LaTeX and returns sanitized fallback HTML", () => {
    expect(() => parseRichContent("Lỗi: $\\unknowncmd{1}$ và $\\frac{1}{$")).not.toThrow();
    const segments = parseRichContent("Lỗi: $\\unknowncmd{1}$");
    expect(segments).toHaveLength(1);
    expect(segments[0].kind).toBe("html");
  });
});

describe("parseRichContent — GFM tables, links, images, SVG, and Mermaid", () => {
  it("wraps GFM tables in .rc-table-wrap and supports LaTeX inside cells", () => {
    const md = [
      "Bảng biến thiên:",
      "",
      "| $x$ | $-\\infty$ | $0$ | $+\\infty$ |",
      "| :--- | :---: | :---: | ---: |",
      "| $y'$ | $-$ | $0$ | $+$ |",
    ].join("\n");

    const segments = parseRichContent(md);
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).toContain('<div class="rc-table-wrap">');
      expect(segments[0].html).toContain("<thead>");
      expect(segments[0].html).toContain("<tbody>");
      expect(segments[0].html).toContain("katex");
    }
  });

  it("hardens external links with target=_blank and rel=noopener noreferrer", () => {
    const segments = parseRichContent("Xem [tài liệu](https://example.com/docs).");
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).toContain('target="_blank"');
      expect(segments[0].html).toContain('rel="noopener noreferrer"');
    }
  });

  it("renders allowed static images with loading=lazy", () => {
    const segments = parseRichContent("![Hình 1](./tests/assets/fig1.png)");
    expect(segments).toHaveLength(1);
    if (segments[0].kind === "html") {
      expect(segments[0].html).toContain('<img');
      expect(segments[0].html).toContain('src="./tests/assets/fig1.png"');
      expect(segments[0].html).toContain('loading="lazy"');
    }
  });

  it("allows safe raw <svg> and fenced ```svg blocks", () => {
    const rawSvg = parseRichContent(
      '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" stroke="currentColor" /></svg>'
    );
    expect(rawSvg).toHaveLength(1);
    if (rawSvg[0].kind === "html") {
      expect(rawSvg[0].html).toContain("<svg");
      expect(rawSvg[0].html).toContain("<circle");
    }

    const fencedSvg = parseRichContent(
      "Hình vẽ:\n\n```svg\n<svg viewBox=\"0 0 60 60\"><rect width=\"40\" height=\"40\" /></svg>\n```"
    );
    expect(fencedSvg).toHaveLength(1);
    if (fencedSvg[0].kind === "html") {
      expect(fencedSvg[0].html).toContain('<div class="rc-svg-wrap">');
      expect(fencedSvg[0].html).toContain("<svg");
      expect(fencedSvg[0].html).toContain("<rect");
    }
  });

  it("extracts one or multiple fenced mermaid blocks in document order", () => {
    const md = [
      "Bước 1:",
      "",
      "```mermaid",
      "flowchart LR",
      "  A[Bắt đầu] --> B[Kết thúc]",
      "```",
      "",
      "Bước 2:",
      "",
      "```mermaid",
      "graph TD",
      "  X --> Y",
      "```",
    ].join("\n");

    const segments = parseRichContent(md);
    expect(segments).toHaveLength(4);
    expect(segments[0].kind).toBe("html");
    expect(segments[1]).toEqual({
      kind: "mermaid",
      code: "flowchart LR\n  A[Bắt đầu] --> B[Kết thúc]",
    });
    expect(segments[2].kind).toBe("html");
    expect(segments[3]).toEqual({
      kind: "mermaid",
      code: "graph TD\n  X --> Y",
    });
  });
});

describe("XSS sanitization", () => {
  it("strips script, iframe, event handlers, javascript links, foreignObject, svg data URLs, and external SVG use", () => {
    const payloads = [
      `<script>alert(1)</script><p>An toàn</p>`,
      `<img src="./tests/assets/a.png" onerror="alert(1)" />`,
      `<a href="javascript:alert(1)">Bấm</a>`,
      `<svg onload="alert(1)" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg>`,
      `<svg viewBox="0 0 10 10"><foreignObject><script>alert(1)</script></foreignObject></svg>`,
      `<iframe src="https://evil.example"></iframe>`,
      `<img src="data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSkvPg==" />`,
      `<svg viewBox="0 0 10 10"><use href="https://evil.example/x.svg#id"></use></svg>`,
    ];

    for (const payload of payloads) {
      const cleaned = sanitizeRichHtml(payload);
      expect(cleaned.toLowerCase()).not.toContain("<script");
      expect(cleaned.toLowerCase()).not.toContain("<iframe");
      expect(cleaned.toLowerCase()).not.toContain("onerror");
      expect(cleaned.toLowerCase()).not.toContain("onload");
      expect(cleaned.toLowerCase()).not.toContain("javascript:");
      expect(cleaned.toLowerCase()).not.toContain("foreignobject");
      expect(cleaned.toLowerCase()).not.toContain("data:image/svg+xml");
      expect(cleaned.toLowerCase()).not.toContain("evil.example");
    }
  });

  it("preserves safe local fragment <use href='#symbol'> inside SVG", () => {
    const cleaned = sanitizeRichHtml(
      `<svg viewBox="0 0 20 20"><defs><circle id="dot" cx="5" cy="5" r="3" /></defs><use href="#dot" /></svg>`
    );
    expect(cleaned).toContain("<use");
    expect(cleaned).toContain('href="#dot"');
  });
});
