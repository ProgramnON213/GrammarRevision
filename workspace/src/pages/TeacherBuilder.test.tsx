// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { McqQuestion, ParseIssue, ParsedQuestion } from "@/types/grammar";
import { buildQuestionId } from "@/utils/questionValidation";

const mockQuestions: ParsedQuestion[] = (() => {
  const q1: McqQuestion = {
    type: "mcq",
    subject: "Tiếng Anh",
    category: "Tenses",
    subcategory: "Past Simple",
    points: 0.5,
    question: "We _____ soccer yesterday.",
    options: ["play", "played", "playing", "plays"],
    correctAnswer: "played",
    explanation: "Past Simple.",
  };
  const q2: McqQuestion = {
    type: "mcq",
    subject: "Toán học",
    category: "Số học",
    subcategory: "Cơ bản",
    points: 1,
    question: "Giá trị $2 + 3$ bằng?",
    options: ["4", "5", "6", "7"],
    correctAnswer: "5",
    explanation: "2 + 3 = 5.",
  };
  return [q1, q2].map((question) => ({
    id: buildQuestionId(question),
    question,
  }));
})();

const mockBankState: {
  questions: ParsedQuestion[];
  issues: ParseIssue[];
  sources: string[];
} = {
  questions: mockQuestions,
  issues: [],
  sources: ["english/tenses.json", "math/basic.json"],
};

vi.mock("@/utils/teacherBank", () => ({
  loadTeacherQuestionBank: () => mockBankState,
}));

import TeacherBuilder from "./TeacherBuilder";

function setInputValue(el: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("TeacherBuilder", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    mockBankState.questions = mockQuestions;
    mockBankState.issues = [];
    mockBankState.sources = ["english/tenses.json", "math/basic.json"];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("renders bank summary, semantic --warn-soft bank issue alert, and pb-28 bottom clearance", () => {
    mockBankState.issues = [
      { fileName: "broken.json", itemIndex: 0, message: "Invalid question" },
    ];

    act(() => {
      root.render(<TeacherBuilder />);
    });

    const outer = container.firstElementChild as HTMLElement;
    expect(outer.className).toContain("pb-28");
    expect(container.textContent).toContain("2 bộ câu hỏi · 2 câu");
    expect(container.textContent).toContain("2 môn học");

    const alert = container.querySelector('[role="alert"]') as HTMLElement;
    expect(alert).not.toBeNull();
    expect(alert.className).toContain("bg-[color:var(--warn-soft)]");
    expect(alert.className).toContain("border-[color:var(--warn-border)]");
    expect(alert.textContent).toContain("Phát hiện 1 lỗi");
  });

  it("keeps Step 3 exclusive to readiness checklist + share link card without duplicate publish buttons or save status", () => {
    act(() => {
      root.render(<TeacherBuilder />);
    });

    const step3Heading = Array.from(container.querySelectorAll("h2")).find((h) =>
      h.textContent?.includes("3. Lưu, xem trước & chia sẻ")
    );
    expect(step3Heading).toBeDefined();
    const step3Card = step3Heading?.closest("div") as HTMLElement;
    expect(step3Card).not.toBeNull();

    // Step 3 has the 3 checklist items and Sao chép liên kết button, NOT publish buttons
    expect(step3Card.querySelectorAll("ul li")).toHaveLength(3);
    expect(step3Card.textContent).toContain("Sao chép liên kết");
    expect(step3Card.textContent).not.toContain("Tải JSON");
    expect(step3Card.textContent).not.toContain("Lưu vào public/tests/");
    expect(step3Card.textContent).not.toContain("Mở xem trước");
  });

  it("renders sticky bottom publish dock with live count/points, readiness transitions, and exclusive publish controls", () => {
    act(() => {
      root.render(<TeacherBuilder />);
    });

    const dock = container.querySelector(".sticky.bottom-0") as HTMLElement;
    expect(dock).not.toBeNull();
    expect(dock.className).toContain("z-20");
    expect(dock.textContent).toContain("Đã chọn: 0 câu · 0 điểm");
    expect(dock.textContent).toContain("Thiếu tên đề thi");

    const downloadBtn = Array.from(dock.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Tải JSON")
    ) as HTMLButtonElement;
    const saveBtn = Array.from(dock.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Lưu vào public/tests/")
    ) as HTMLButtonElement;
    expect(downloadBtn.disabled).toBe(true);
    expect(saveBtn.disabled).toBe(true);

    // Fill title -> blocker becomes missing questions
    const titleInput = container.querySelector("#teacher-test-title") as HTMLInputElement;
    act(() => {
      setInputValue(titleInput, "Đề kiểm tra thử");
    });
    expect(dock.textContent).toContain("Cần chọn ít nhất 1 câu");

    // Set invalid token -> blocker becomes invalid token
    const tokenInput = container.querySelector("#teacher-test-token") as HTMLInputElement;
    act(() => {
      setInputValue(tokenInput, "ab");
    });
    expect(dock.textContent).toContain("Mã đề chưa hợp lệ");

    // Fix token and add 1 question -> ready to publish!
    act(() => {
      setInputValue(tokenInput, "de-thu-1234");
    });
    const addButtons = Array.from(container.querySelectorAll("article button[aria-pressed]"));
    act(() => {
      (addButtons[0] as HTMLButtonElement).click();
    });

    expect(dock.textContent).toContain("Đã chọn: 1 câu · 0.5 điểm");
    expect(dock.textContent).toContain("Sẵn sàng xuất bản");
    expect(downloadBtn.disabled).toBe(false);
    expect(saveBtn.disabled).toBe(false);
  });

  it("publishes via /__dev/save-test inside sticky dock, displays single status, and reveals Mở xem trước link", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        token: "de-save-9999",
        filePath: "workspace/public/tests/de-save-9999.json",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    act(() => {
      root.render(<TeacherBuilder />);
    });

    act(() => {
      setInputValue(
        container.querySelector("#teacher-test-title") as HTMLInputElement,
        "Đề xuất bản"
      );
      setInputValue(
        container.querySelector("#teacher-test-token") as HTMLInputElement,
        "de-save-9999"
      );
    });
    const firstAddBtn = container.querySelector(
      "article button[aria-pressed]"
    ) as HTMLButtonElement;
    act(() => {
      firstAddBtn.click();
    });

    const dock = container.querySelector(".sticky.bottom-0") as HTMLElement;
    const saveBtn = Array.from(dock.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Lưu vào public/tests/")
    ) as HTMLButtonElement;

    await act(async () => {
      saveBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/__dev/save-test",
      expect.objectContaining({ method: "POST" })
    );

    const statusNodes = dock.querySelectorAll('[role="status"]');
    expect(statusNodes).toHaveLength(1);
    expect(statusNodes[0].textContent).toContain("workspace/public/tests/de-save-9999.json");

    // Step 3 must NOT have any duplicate save status
    const step3Card = Array.from(container.querySelectorAll("h2"))
      .find((h) => h.textContent?.includes("3. Lưu, xem trước & chia sẻ"))
      ?.closest("div") as HTMLElement;
    expect(step3Card.querySelector('[role="status"]')).toBeNull();

    const previewLink = dock.querySelector('a[href="#/t/de-save-9999"]') as HTMLAnchorElement;
    expect(previewLink).not.toBeNull();
    expect(previewLink.textContent).toContain("Mở xem trước");
  });

  it("displays single role=alert inside sticky dock when save fails and supports JSON download", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ ok: false, message: "Lỗi ghi tệp JSON." }),
      })
    );
    const createObjectUrlMock = vi.fn(() => "blob:mock-url");
    const revokeObjectUrlMock = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createObjectUrlMock,
      revokeObjectURL: revokeObjectUrlMock,
    });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    act(() => {
      root.render(<TeacherBuilder />);
    });

    act(() => {
      setInputValue(
        container.querySelector("#teacher-test-title") as HTMLInputElement,
        "Đề kiểm tra lỗi"
      );
      setInputValue(
        container.querySelector("#teacher-test-token") as HTMLInputElement,
        "de-error-1234"
      );
    });
    act(() => {
      (container.querySelector("article button[aria-pressed]") as HTMLButtonElement).click();
    });

    const dock = container.querySelector(".sticky.bottom-0") as HTMLElement;
    const downloadBtn = Array.from(dock.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Tải JSON")
    ) as HTMLButtonElement;
    act(() => {
      downloadBtn.click();
    });
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith("blob:mock-url");

    const saveBtn = Array.from(dock.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Lưu vào public/tests/")
    ) as HTMLButtonElement;

    await act(async () => {
      saveBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    const alerts = dock.querySelectorAll('[role="alert"]');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].textContent).toContain("Lỗi ghi tệp JSON.");

    const step3Card = Array.from(container.querySelectorAll("h2"))
      .find((h) => h.textContent?.includes("3. Lưu, xem trước & chia sẻ"))
      ?.closest("div") as HTMLElement;
    expect(step3Card.querySelector('[role="alert"]')).toBeNull();
  });
});
