import { EventEmitter } from "node:events";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSaveTestMiddleware } from "./saveTestMiddleware";

type MockResponse = {
  statusCode: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

function createValidTest(token = "unit-test-1234") {
  return {
    version: 1,
    token,
    title: "Unit 1 — Past Simple",
    settings: {
      timeLimitMinutes: 15,
      shuffleQuestions: false,
      shuffleOptions: false,
      showExplanations: true,
      allowRetake: true,
      requireStudentName: false,
    },
    questions: [
      {
        category: "Tenses",
        subcategory: "Past Simple",
        question: "We _____ (play) soccer yesterday.",
        options: ["play", "played", "playing", "plays"],
        correctAnswer: "played",
        explanation: "Regular verb adds -ed.",
      },
    ],
  };
}

function invokeMiddleware(
  handler: (req: IncomingMessage, res: ServerResponse) => void,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer;
  }
): Promise<MockResponse> {
  return new Promise((resolve) => {
    const req = new EventEmitter() as IncomingMessage;
    req.method = options.method ?? "POST";
    req.headers = {
      host: "localhost:5173",
      origin: "http://localhost:5173",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
      ...(options.headers ?? {}),
    };
    req.destroy = () => {
      req.emit("close");
      return req;
    };

    const headers: Record<string, string> = {};
    const mockRes = {
      statusCode: 200,
      writableEnded: false,
      setHeader(name: string, value: string) {
        headers[name.toLowerCase()] = value;
      },
      end(chunk?: string) {
        mockRes.writableEnded = true;
        resolve({
          statusCode: mockRes.statusCode,
          headers,
          body: chunk ? (JSON.parse(chunk) as Record<string, unknown>) : {},
        });
      },
    };
    const res = mockRes as unknown as ServerResponse;

    handler(req, res);

    if (!mockRes.writableEnded) {
      if (options.body !== undefined) {
        const buf = typeof options.body === "string" ? Buffer.from(options.body, "utf8") : options.body;
        req.emit("data", buf);
      }
      if (!mockRes.writableEnded) {
        req.emit("end");
      }
    }
  });
}

describe("createSaveTestMiddleware", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "grammar-save-test-"));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("writes a valid test JSON file for same-origin localhost JSON requests", async () => {
    const handler = createSaveTestMiddleware(tempDir);
    const content = JSON.stringify(createValidTest("past-simple-9f8e7d6c"), null, 2);

    const res = await invokeMiddleware(handler, {
      body: JSON.stringify({ token: "past-simple-9f8e7d6c", content }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.ok).toBe(true);
    const written = fs.readFileSync(path.join(tempDir, "past-simple-9f8e7d6c.json"), "utf8");
    expect(written).toBe(content);
  });

  it("blocks cross-origin and non-localhost requests (CSRF protection)", async () => {
    const handler = createSaveTestMiddleware(tempDir);
    const body = JSON.stringify({
      token: "csrf-test-1234",
      content: JSON.stringify(createValidTest("csrf-test-1234")),
    });

    const evilOrigin = await invokeMiddleware(handler, {
      headers: { origin: "https://evil.example" },
      body,
    });
    expect(evilOrigin.statusCode).toBe(403);

    const crossSiteFetch = await invokeMiddleware(handler, {
      headers: { "sec-fetch-site": "cross-site" },
      body,
    });
    expect(crossSiteFetch.statusCode).toBe(403);

    const nonLoopbackHost = await invokeMiddleware(handler, {
      headers: { host: "192.168.1.10:5173", origin: "http://192.168.1.10:5173" },
      body,
    });
    expect(nonLoopbackHost.statusCode).toBe(403);

    expect(fs.readdirSync(tempDir)).toEqual([]);
  });

  it("rejects non-JSON Content-Type (blocks browser CORS simple POST)", async () => {
    const handler = createSaveTestMiddleware(tempDir);
    const res = await invokeMiddleware(handler, {
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({
        token: "plain-test-1234",
        content: JSON.stringify(createValidTest("plain-test-1234")),
      }),
    });

    expect(res.statusCode).toBe(415);
    expect(fs.readdirSync(tempDir)).toEqual([]);
  });

  it("rejects non-POST methods, invalid tokens, path traversal, and invalid question schemas", async () => {
    const handler = createSaveTestMiddleware(tempDir);

    const getRes = await invokeMiddleware(handler, { method: "GET" });
    expect(getRes.statusCode).toBe(405);

    const traversal = await invokeMiddleware(handler, {
      body: JSON.stringify({
        token: "../evil",
        content: JSON.stringify(createValidTest("../evil")),
      }),
    });
    expect(traversal.statusCode).toBe(400);

    const badQuestion = createValidTest("bad-q-1234");
    badQuestion.questions[0].correctAnswer = "not-in-options";
    const schemaRes = await invokeMiddleware(handler, {
      body: JSON.stringify({
        token: "bad-q-1234",
        content: JSON.stringify(badQuestion),
      }),
    });
    expect(schemaRes.statusCode).toBe(400);

    const dupTest = createValidTest("dup-q-1234");
    dupTest.questions.push({ ...dupTest.questions[0] });
    const dupRes = await invokeMiddleware(handler, {
      body: JSON.stringify({
        token: "dup-q-1234",
        content: JSON.stringify(dupTest),
      }),
    });
    expect(dupRes.statusCode).toBe(400);
    expect(fs.readdirSync(tempDir)).toEqual([]);
  });

  it("writes a valid V2 multi-type test JSON file with subject, multi_select, and true_false", async () => {
    const handler = createSaveTestMiddleware(tempDir);
    const v2Test = {
      version: 2,
      token: "v2-mixed-abcd1234",
      title: "Đề tổng hợp V2",
      subject: "Tổng hợp",
      settings: {
        timeLimitMinutes: 15,
        shuffleQuestions: false,
        shuffleOptions: false,
        showExplanations: true,
        allowRetake: true,
        requireStudentName: true,
      },
      questions: [
        {
          type: "multi_select",
          subject: "Toán",
          category: "Số học",
          subcategory: "Số nguyên tố",
          points: 0.5,
          question: "Chọn số nguyên tố:",
          options: ["2", "4", "7"],
          correctAnswers: ["2", "7"],
          explanation: "2 và 7 là số nguyên tố.",
        },
        {
          type: "true_false",
          subject: "Hóa học",
          category: "Vô cơ",
          subcategory: "pH",
          points: 1,
          question: "Xét các phát biểu:",
          statements: [
            { id: "a", text: "HCl là axit.", correct: true },
            { id: "b", text: "NaCl là bazơ.", correct: false },
          ],
          explanation: "Kiến thức cơ bản.",
        },
      ],
    };
    const content = JSON.stringify(v2Test, null, 2);

    const res = await invokeMiddleware(handler, {
      body: JSON.stringify({ token: "v2-mixed-abcd1234", content }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(fs.readFileSync(path.join(tempDir, "v2-mixed-abcd1234.json"), "utf8")).toBe(content);
  });

  it("enforces the 1MB body size limit", async () => {
    const handler = createSaveTestMiddleware(tempDir);
    const oversized = Buffer.alloc(1024 * 1024 + 64, "a");

    const res = await invokeMiddleware(handler, { body: oversized });
    expect(res.statusCode).toBe(413);
  });

  it("rejects writing when the target path is a symbolic link", async () => {
    const handler = createSaveTestMiddleware(tempDir);
    const token = "symlink-guard-1234";
    const targetPath = path.join(tempDir, `${token}.json`);
    fs.writeFileSync(targetPath, "original-sentinel", "utf8");

    const lstatSpy = vi.spyOn(fs, "lstatSync").mockReturnValue({
      isSymbolicLink: () => true,
      isFile: () => false,
    } as fs.Stats);

    try {
      const res = await invokeMiddleware(handler, {
        body: JSON.stringify({
          token,
          content: JSON.stringify(createValidTest(token)),
        }),
      });

      expect(res.statusCode).toBe(400);
      expect(res.body.ok).toBe(false);
      expect(fs.readFileSync(targetPath, "utf8")).toBe("original-sentinel");
    } finally {
      lstatSpy.mockRestore();
    }
  });
});
