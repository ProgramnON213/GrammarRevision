import DOMPurify from "dompurify";
import katex from "katex";
import "katex/contrib/mhchem";
import { marked } from "marked";

export type RichContentSegment =
  | { kind: "html"; html: string }
  | { kind: "mermaid"; code: string };

export type ParseRichContentOptions = {
  inline?: boolean;
};

const SAFE_RASTER_DATA_URL = /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/= ]+$/i;
const SAFE_HTTP_URL = /^https?:\/\//i;
const SAFE_MAILTO_URL = /^mailto:/i;
const SAFE_LOCAL_FRAGMENT = /^#[A-Za-z_][A-Za-z0-9_.:-]*$/;
const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
// eslint-disable-next-line no-control-regex
const HAS_CONTROL_CHAR = /[\u0000-\u001f\u007f]/;
const UNSAFE_STYLE_RE = /url\s*\(|@import|expression\s*\(|behavior\s*:|-moz-binding\s*:|position\s*:\s*(?:fixed|sticky)\b/i;
const ABSOLUTE_POSITION_RE = /position\s*:\s*absolute\b/i;
const OPEN_FENCE_RE = /^[ \t]*(`{3,}|~{3,})[ \t]*([^\s`~]*)[ \t]*$/;
const CLOSE_BACKTICK_FENCE_RE = /^[ \t]*(`{3,})[ \t]*$/;
const CLOSE_TILDE_FENCE_RE = /^[ \t]*(~{3,})[ \t]*$/;
const CODE_FENCE_LINE_RE = /^[ \t]*(`{3,}|~{3,})[^\n]*$/;
const BLOCK_CONSTRUCT_RE = /(^|\n)[ \t]*(?:#{1,6} |[-*+] |\d+\. |> |---+$|\*\*\*+$)/;
const TABLE_CONSTRUCT_RE = /(^|\n)\|?[^\n]*\|[^\n]*\n\|?[ \t:|-]*-{3,}[ \t:|-]*(\n|$)/;
const BLOCK_HTML_TAG_RE = /<(?:svg|table|div|p|ul|ol|pre|blockquote|h[1-6])\b/i;

const PURIFY_CONFIG = {
  USE_PROFILES: { html: true, svg: true, mathMl: true },
  FORBID_TAGS: [
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "form",
    "input",
    "textarea",
    "select",
    "button",
    "foreignobject",
    "foreignObject",
    "animate",
    "animatemotion",
    "animatetransform",
    "set",
    "meta",
    "link",
    "base",
  ],
  FORBID_ATTR: ["srcset"],
  ADD_TAGS: ["use"],
  ADD_ATTR: ["target", "rel", "loading"],
};

let purifyHooksRegistered = false;

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || HAS_CONTROL_CHAR.test(trimmed)) return false;
  if (trimmed.startsWith("//")) return false;
  if (SAFE_HTTP_URL.test(trimmed)) return true;
  if (SAFE_RASTER_DATA_URL.test(trimmed)) return true;
  if (HAS_SCHEME.test(trimmed)) return false;
  return true;
}

function isSafeLinkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || HAS_CONTROL_CHAR.test(trimmed)) return false;
  if (trimmed.startsWith("//")) return false;
  if (trimmed.startsWith("#")) return true;
  if (SAFE_HTTP_URL.test(trimmed) || SAFE_MAILTO_URL.test(trimmed)) return true;
  if (HAS_SCHEME.test(trimmed)) return false;
  return true;
}

function ensurePurifyHooks(): void {
  if (purifyHooksRegistered || typeof window === "undefined") return;
  purifyHooksRegistered = true;

  DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
    const tag = node.tagName.toLowerCase();
    const attr = data.attrName.toLowerCase();
    const val = (data.attrValue ?? "").trim();

    if (tag === "img" && attr === "src") {
      if (!isSafeMediaUrl(val)) {
        data.keepAttr = false;
      }
      return;
    }

    if (tag === "a" && (attr === "href" || attr === "xlink:href")) {
      if (!isSafeLinkUrl(val)) {
        data.keepAttr = false;
      }
      return;
    }

    if (attr === "style") {
      const insideKatex = typeof node.closest === "function" && node.closest(".katex") !== null;
      if (UNSAFE_STYLE_RE.test(val) || (!insideKatex && ABSOLUTE_POSITION_RE.test(val))) {
        data.keepAttr = false;
      }
      return;
    }

    if (
      (tag === "use" || tag === "image" || tag === "feimage") &&
      (attr === "href" || attr === "xlink:href")
    ) {
      if (!SAFE_LOCAL_FRAGMENT.test(val)) {
        data.keepAttr = false;
      }
    }
  });

  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    const tag = node.tagName.toLowerCase();
    if (tag === "a") {
      const href = (node.getAttribute("href") ?? node.getAttribute("xlink:href") ?? "").trim();
      if (SAFE_HTTP_URL.test(href)) {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener noreferrer");
      } else {
        node.removeAttribute("target");
      }
    } else if (tag === "img") {
      if (!node.getAttribute("loading")) {
        node.setAttribute("loading", "lazy");
      }
    }
  });
}

export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml) return "";
  ensurePurifyHooks();
  return DOMPurify.sanitize(rawHtml, PURIFY_CONFIG);
}

function createSentinelPrefix(input: string): string {
  let suffix = 0;
  let prefix = "ZXRC";
  while (input.includes(prefix)) {
    suffix += 1;
    prefix = `ZXRC${suffix}Q`;
  }
  return prefix;
}

function getCloseFenceRegex(fenceChar: string): RegExp {
  return fenceChar === "`" ? CLOSE_BACKTICK_FENCE_RE : CLOSE_TILDE_FENCE_RE;
}

type RawBlock =
  | { kind: "markdown"; text: string }
  | { kind: "mermaid"; code: string };

function splitSpecialFences(
  input: string,
  sentinel: string
): { blocks: RawBlock[]; svgMap: Map<string, string> } {
  const lines = input.replace(/\r\n/g, "\n").split("\n");
  const blocks: RawBlock[] = [];
  const svgMap = new Map<string, string>();

  let mdLines: string[] = [];
  let specialKind: "mermaid" | "svg" | null = null;
  let specialFenceLen = 0;
  let specialLines: string[] = [];
  let inOtherFence = false;
  let otherFenceChar = "";
  let otherFenceLen = 0;
  let svgCounter = 0;

  const flushMarkdown = () => {
    if (mdLines.length > 0) {
      const text = mdLines.join("\n");
      if (text.trim().length > 0) {
        blocks.push({ kind: "markdown", text });
      }
      mdLines = [];
    }
  };

  for (const line of lines) {
    if (specialKind !== null) {
      const closeMatch = line.match(CLOSE_BACKTICK_FENCE_RE);
      if (closeMatch && closeMatch[1].length >= specialFenceLen) {
        if (specialKind === "mermaid") {
          const code = specialLines.join("\n").trim();
          if (code.length > 0) {
            blocks.push({ kind: "mermaid", code });
          }
        } else {
          const svgRaw = specialLines.join("\n").trim();
          if (svgRaw.length > 0) {
            const token = `${sentinel}SVG${svgCounter}XZ`;
            svgCounter += 1;
            svgMap.set(token, `<div class="rc-svg-wrap">${svgRaw}</div>`);
            mdLines.push("", token, "");
          }
        }
        specialKind = null;
        specialFenceLen = 0;
        specialLines = [];
      } else {
        specialLines.push(line);
      }
      continue;
    }

    if (inOtherFence) {
      mdLines.push(line);
      const closeMatch = line.match(getCloseFenceRegex(otherFenceChar));
      if (closeMatch && closeMatch[1].length >= otherFenceLen) {
        inOtherFence = false;
        otherFenceChar = "";
        otherFenceLen = 0;
      }
      continue;
    }

    const fenceOpen = line.match(OPEN_FENCE_RE);
    if (fenceOpen) {
      const marker = fenceOpen[1];
      const lang = fenceOpen[2].toLowerCase();
      if (marker[0] === "`" && (lang === "mermaid" || lang === "svg")) {
        if (lang === "mermaid") {
          flushMarkdown();
        }
        specialKind = lang;
        specialFenceLen = marker.length;
        specialLines = [];
        continue;
      }
      inOtherFence = true;
      otherFenceChar = marker[0];
      otherFenceLen = marker.length;
      mdLines.push(line);
      continue;
    }

    mdLines.push(line);
  }

  // Unclosed special fence: preserve cleanly as raw text/code rather than dropping it
  if (specialKind !== null) {
    mdLines.push("```" + specialKind, ...specialLines);
  }
  flushMarkdown();

  return { blocks, svgMap };
}

function protectCodeRegions(
  text: string,
  sentinel: string
): { text: string; codeMap: Map<string, string> } {
  const codeMap = new Map<string, string>();
  let counter = 0;
  let out = "";
  let i = 0;
  const len = text.length;

  while (i < len) {
    // Check fenced code block at start of line (slice only current line to stay O(N))
    const atLineStart = i === 0 || text[i - 1] === "\n";
    if (atLineStart) {
      const firstNl = text.indexOf("\n", i);
      if (firstNl !== -1) {
        const openingLine = text.slice(i, firstNl);
        const fenceMatch = openingLine.match(CODE_FENCE_LINE_RE);
        if (fenceMatch) {
          const marker = fenceMatch[1];
          const closeRe = getCloseFenceRegex(marker[0]);
          const fenceLen = marker.length;
          let searchPos = firstNl + 1;
          let endPos = len;

          while (searchPos < len) {
            const nextNl = text.indexOf("\n", searchPos);
            const lineEnd = nextNl === -1 ? len : nextNl;
            const line = text.slice(searchPos, lineEnd);
            const closeMatch = line.match(closeRe);
            if (closeMatch && closeMatch[1].length >= fenceLen) {
              endPos = nextNl === -1 ? len : nextNl + 1;
              break;
            }
            if (nextNl === -1) break;
            searchPos = nextNl + 1;
          }

          const token = `${sentinel}CODE${counter}XZ`;
          counter += 1;
          codeMap.set(token, text.slice(i, endPos));
          out += token;
          i = endPos;
          continue;
        }
      }
    }

    // Check inline code span (`...`)
    if (text[i] === "`") {
      let ticks = 0;
      while (i + ticks < len && text[i + ticks] === "`") {
        ticks += 1;
      }
      const closer = "`".repeat(ticks);
      let search = i + ticks;
      let found = -1;
      while (search < len) {
        const idx = text.indexOf(closer, search);
        if (idx === -1) break;
        const beforeOk = idx === i + ticks || text[idx - 1] !== "`";
        const afterOk = idx + ticks >= len || text[idx + ticks] !== "`";
        if (beforeOk && afterOk) {
          found = idx;
          break;
        }
        search = idx + 1;
      }
      if (found !== -1) {
        const endPos = found + ticks;
        const token = `${sentinel}CODE${counter}XZ`;
        counter += 1;
        codeMap.set(token, text.slice(i, endPos));
        out += token;
        i = endPos;
        continue;
      }
      // Unmatched backtick run: emit the entire run verbatim so shorter runs inside don't pair
      out += closer;
      i += ticks;
      continue;
    }

    out += text[i];
    i += 1;
  }

  return { text: out, codeMap };
}

function renderLatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: "ignore",
      trust: false,
      maxExpand: 200,
      maxSize: 100,
    });
  } catch {
    return expr;
  }
}

function extractAndRenderMath(
  text: string,
  sentinel: string
): {
  text: string;
  mathMap: Map<string, string>;
  hasDisplayMath: boolean;
} {
  const mathMap = new Map<string, string>();
  let counter = 0;
  let hasDisplayMath = false;
  let out = "";
  let i = 0;
  const len = text.length;

  const pushMath = (expr: string, displayMode: boolean) => {
    if (displayMode) hasDisplayMath = true;
    const token = `${sentinel}MATH${counter}XZ`;
    counter += 1;
    mathMap.set(token, renderLatex(expr, displayMode));
    out += token;
  };

  while (i < len) {
    // Escaped delimiter: preserve as-is (e.g. \$100 or \\ before a delimiter)
    if (text[i] === "\\" && i + 1 < len) {
      const next = text[i + 1];

      // Escaped backslash: emit both so \\$x$ still opens math and \\[ stays literal
      if (next === "\\") {
        out += "\\\\";
        i += 2;
        continue;
      }

      // Display math \[ ... \]
      if (next === "[") {
        const closeIdx = text.indexOf("\\]", i + 2);
        if (closeIdx !== -1) {
          pushMath(text.slice(i + 2, closeIdx), true);
          i = closeIdx + 2;
          continue;
        }
      }

      // Inline math \( ... \)
      if (next === "(") {
        const closeIdx = text.indexOf("\\)", i + 2);
        if (closeIdx !== -1) {
          pushMath(text.slice(i + 2, closeIdx), false);
          i = closeIdx + 2;
          continue;
        }
      }

      // Escaped dollar or other escaped char: skip both chars so \$ never opens math
      if (next === "$") {
        out += "\\$";
        i += 2;
        continue;
      }
    }

    // Display math $$ ... $$
    if (text[i] === "$" && text[i + 1] === "$") {
      let search = i + 2;
      let closeIdx = -1;
      while (search < len) {
        const idx = text.indexOf("$$", search);
        if (idx === -1) break;
        if (text[idx - 1] !== "\\") {
          closeIdx = idx;
          break;
        }
        search = idx + 2;
      }
      if (closeIdx !== -1) {
        const expr = text.slice(i + 2, closeIdx);
        if (expr.trim().length > 0) {
          pushMath(expr, true);
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // Inline math $ ... $ with Pandoc currency protection
    if (text[i] === "$" && text[i + 1] !== "$") {
      const afterOpen = text[i + 1];
      if (afterOpen !== undefined && !/\s/.test(afterOpen)) {
        let search = i + 1;
        let closeIdx = -1;
        while (search < len) {
          const ch = text[search];
          if (ch === "\\" && search + 1 < len) {
            search += 2;
            continue;
          }
          if (ch === "\n" && text[search + 1] === "\n") {
            break;
          }
          if (ch === "$") {
            const beforeClose = text[search - 1];
            const afterClose = text[search + 1];
            const validClose =
              beforeClose !== undefined &&
              !/\s/.test(beforeClose) &&
              (afterClose === undefined || !/[0-9]/.test(afterClose));
            if (validClose && search > i + 1) {
              closeIdx = search;
              break;
            }
            // Do not cross an invalid $ (e.g. currency "$5 và $10")
            break;
          }
          search += 1;
        }

        if (closeIdx !== -1) {
          pushMath(text.slice(i + 1, closeIdx), false);
          i = closeIdx + 1;
          continue;
        }
      }
    }

    out += text[i];
    i += 1;
  }

  return { text: out, mathMap, hasDisplayMath };
}

function containsBlockConstruct(
  markdown: string,
  hasDisplayMath: boolean,
  sentinel: string
): boolean {
  if (hasDisplayMath) return true;
  if (/\n[ \t]*\n/.test(markdown)) return true;
  if (/(^|\n)[ \t]*(?:```|~~~)/.test(markdown)) return true;
  if (BLOCK_CONSTRUCT_RE.test(markdown)) return true;
  if (TABLE_CONSTRUCT_RE.test(markdown)) return true;
  if (markdown.includes(`${sentinel}SVG`)) return true;
  if (BLOCK_HTML_TAG_RE.test(markdown)) return true;
  return false;
}

function replacePlaceholders(
  source: string,
  replacements: ReadonlyMap<string, string>,
  unwrapParagraph = false
): string {
  let out = source;
  for (const [token, replacement] of replacements.entries()) {
    if (unwrapParagraph) {
      out = out.replace(`<p>${token}</p>`, () => replacement);
    }
    out = out.replace(token, () => replacement);
  }
  return out;
}

function wrapTablesInHtml(html: string): string {
  if (!html.includes("<table")) return html;
  if (typeof document === "undefined") {
    return html.replace(/<table\b[\s\S]*?<\/table>/gi, (match) => `<div class="rc-table-wrap">${match}</div>`);
  }

  const template = document.createElement("template");
  template.innerHTML = html;
  const tables = Array.from(template.content.querySelectorAll("table"));
  for (const table of tables) {
    const parent = table.parentElement;
    if (parent && parent.classList.contains("rc-table-wrap")) continue;
    const wrapper = document.createElement("div");
    wrapper.className = "rc-table-wrap";
    table.replaceWith(wrapper);
    wrapper.appendChild(table);
  }
  return template.innerHTML;
}

function renderMarkdownChunk(
  markdown: string,
  svgMap: ReadonlyMap<string, string>,
  inline: boolean,
  sentinel: string
): string {
  const { text: codeProtected, codeMap } = protectCodeRegions(markdown, sentinel);
  const { text: mathProtected, mathMap, hasDisplayMath } = extractAndRenderMath(
    codeProtected,
    sentinel
  );

  // Restore code spans/blocks before marked parses them
  const restoredForMarked = replacePlaceholders(mathProtected, codeMap);

  const useInlineParser =
    inline && !containsBlockConstruct(restoredForMarked, hasDisplayMath, sentinel);
  const parsed = useInlineParser
    ? (marked.parseInline(restoredForMarked, { gfm: true, breaks: false, async: false }) as string)
    : (marked.parse(restoredForMarked, { gfm: true, breaks: false, async: false }) as string);

  const withMath = replacePlaceholders(parsed, mathMap);
  const restoredHtml = replacePlaceholders(withMath, svgMap, true);

  const sanitized = sanitizeRichHtml(restoredHtml);
  return wrapTablesInHtml(sanitized).trim();
}

export function parseRichContent(
  input: string,
  options?: ParseRichContentOptions
): RichContentSegment[] {
  if (!input || !input.trim()) return [];

  const inline = options?.inline ?? false;
  const sentinel = createSentinelPrefix(input);
  const { blocks, svgMap } = splitSpecialFences(input, sentinel);
  const segments: RichContentSegment[] = [];

  for (const block of blocks) {
    if (block.kind === "mermaid") {
      segments.push({ kind: "mermaid", code: block.code });
    } else {
      const html = renderMarkdownChunk(block.text, svgMap, inline && blocks.length === 1, sentinel);
      if (html.length > 0) {
        segments.push({ kind: "html", html });
      }
    }
  }

  return segments;
}
