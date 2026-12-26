// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ProgressBar from "./ProgressBar";

describe("ProgressBar", () => {
  it("renders accessible progressbar attributes and computed percentage width", () => {
    const html = renderToStaticMarkup(
      <ProgressBar value={3} max={12} label="Tiến độ làm bài" />
    );

    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Tiến độ làm bài"');
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuemax="12"');
    expect(html).toContain('aria-valuenow="3"');
    expect(html).toContain("width:25%");
  });

  it("clamps negative and over-max values safely", () => {
    const underHtml = renderToStaticMarkup(<ProgressBar value={-5} max={10} />);
    expect(underHtml).toContain('aria-valuenow="0"');
    expect(underHtml).toContain("width:0%");

    const overHtml = renderToStaticMarkup(<ProgressBar value={25} max={10} />);
    expect(overHtml).toContain('aria-valuenow="10"');
    expect(overHtml).toContain("width:100%");
  });

  it("handles zero or negative max gracefully without NaN", () => {
    const html = renderToStaticMarkup(<ProgressBar value={4} max={0} />);
    expect(html).toContain('aria-valuemax="0"');
    expect(html).toContain('aria-valuenow="0"');
    expect(html).toContain("width:0%");
    expect(html).not.toContain("NaN");
  });

  it("applies semantic tone fills (ok, accent, warn, bad)", () => {
    const okHtml = renderToStaticMarkup(<ProgressBar value={1} max={2} tone="ok" />);
    expect(okHtml).toContain("var(--ok-solid)");

    const accentHtml = renderToStaticMarkup(<ProgressBar value={1} max={2} tone="accent" />);
    expect(accentHtml).toContain("var(--accent)");

    const warnHtml = renderToStaticMarkup(<ProgressBar value={1} max={2} tone="warn" />);
    expect(warnHtml).toContain("var(--warn-solid)");

    const badHtml = renderToStaticMarkup(<ProgressBar value={1} max={2} tone="bad" />);
    expect(badHtml).toContain("var(--bad-solid)");
  });
});
