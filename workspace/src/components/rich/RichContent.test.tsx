// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RichContent } from "./RichContent";

describe("RichContent", () => {
  it("renders simple inline text and math inside a <span> without <p> wrappers", () => {
    const html = renderToStaticMarkup(
      <RichContent content="Nghiệm **$x = 2$**" inline className="custom-opt" />
    );

    expect(html.startsWith("<span ")).toBe(true);
    expect(html).toContain("rich-content-inline");
    expect(html).toContain("custom-opt");
    expect(html).toContain("<strong>");
    expect(html).toContain("katex");
    expect(html).not.toContain("<p>");
  });

  it("upgrades inline mode to block container when content contains a table", () => {
    const md = "| $x$ | $y$ |\n|---|---|\n| 1 | 2 |";
    const html = renderToStaticMarkup(<RichContent content={md} inline />);

    expect(html.startsWith("<div ")).toBe(true);
    expect(html).toContain('class="rc-table-wrap"');
    expect(html).toContain("<table>");
  });

  it("renders ordered HTML and lazy Mermaid placeholder segments in block mode", () => {
    const md = [
      "Mở đầu với $\\ce{H2O}$",
      "",
      "```mermaid",
      "graph TD",
      "A --> B",
      "```",
      "",
      "Kết thúc",
    ].join("\n");

    const html = renderToStaticMarkup(<RichContent content={md} />);

    expect(html.startsWith("<div ")).toBe(true);
    expect(html).toContain("Mở đầu với");
    expect(html).toContain("Đang tải sơ đồ...");
    expect(html).toContain("Kết thúc");
    expect(html.indexOf("Mở đầu với")).toBeLessThan(html.indexOf("Đang tải sơ đồ..."));
    expect(html.indexOf("Đang tải sơ đồ...")).toBeLessThan(html.indexOf("Kết thúc"));
  });

  it("handles empty content cleanly without crashing", () => {
    const html = renderToStaticMarkup(<RichContent content="   " />);
    expect(html).toContain("rich-content");
  });
});
