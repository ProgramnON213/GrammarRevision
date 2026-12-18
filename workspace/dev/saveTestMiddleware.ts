import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

const TOKEN_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_TITLE_LENGTH = 160;
const MIN_TIME_LIMIT_MINUTES = 1;
const MAX_TIME_LIMIT_MINUTES = 300;
const BOOLEAN_SETTING_KEYS = [
  "shuffleQuestions",
  "shuffleOptions",
  "showExplanations",
  "allowRetake",
  "requireStudentName",
] as const;

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: Record<string, unknown>
): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isLoopbackHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "localhost" || lower === "127.0.0.1" || lower === "[::1]" || lower === "::1";
}

function isSameOriginLocalRequest(req: IncomingMessage): boolean {
  const hostHeader = req.headers.host;
  if (!hostHeader) return false;

  let parsedHost: URL;
  try {
    parsedHost = new URL(`http://${hostHeader}`);
  } catch {
    return false;
  }
  if (!isLoopbackHostname(parsedHost.hostname)) {
    return false;
  }

  const fetchSite = req.headers["sec-fetch-site"];
  if (typeof fetchSite === "string" && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }

  const originHeader = req.headers.origin;
  if (typeof originHeader === "string") {
    try {
      const originUrl = new URL(originHeader);
      if (
        (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") ||
        originUrl.host.toLowerCase() !== parsedHost.host.toLowerCase()
      ) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

function isJsonContentType(contentTypeHeader: string | string[] | undefined): boolean {
  if (typeof contentTypeHeader !== "string") return false;
  const mediaType = contentTypeHeader.split(";")[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

function validateQuestionItem(raw: unknown): string | null {
  if (!isPlainObject(raw)) return "Question item is not an object.";
  if (!isNonEmptyString(raw.category)) return 'Question missing valid "category".';
  if (!isNonEmptyString(raw.subcategory)) return 'Question missing valid "subcategory".';
  if (!isNonEmptyString(raw.question)) return 'Question missing valid "question".';
  if (!isNonEmptyString(raw.explanation)) return 'Question missing valid "explanation".';
  if (!Array.isArray(raw.options) || raw.options.length < 2) {
    return 'Question "options" must have at least 2 choices.';
  }
  if (!raw.options.every(isNonEmptyString)) {
    return 'Every value in question "options" must be a non-empty string.';
  }
  if (!isNonEmptyString(raw.correctAnswer) || !raw.options.includes(raw.correctAnswer)) {
    return 'Question "correctAnswer" must match one of "options".';
  }
  return null;
}

/**
 * Self-contained Node validator mirroring workspace/src/utils/testPackage.ts.
 * Kept independent of "@/..." imports because Vite executes vite.config.ts in
 * Node before frontend path aliases apply. Update alongside testPackage.ts if
 * the TestDefinition or Question schema changes (see docs/decisions/ADR-002).
 */
function validateSerializedTest(raw: unknown, expectedToken: string): string | null {
  if (!isPlainObject(raw)) return "Test payload must be a JSON object.";
  if (raw.version !== 1) return 'Unsupported or missing test "version".';
  if (raw.token !== expectedToken) return "Test token mismatch.";
  if (typeof raw.title !== "string") return 'Missing or invalid "title".';
  const title = raw.title.trim();
  if (title.length === 0 || title.length > MAX_TITLE_LENGTH) {
    return `"title" must be 1 to ${MAX_TITLE_LENGTH} characters.`;
  }
  if (raw.description !== undefined && typeof raw.description !== "string") {
    return '"description" must be a string.';
  }
  if (
    raw.createdAt !== undefined &&
    (typeof raw.createdAt !== "string" || Number.isNaN(Date.parse(raw.createdAt)))
  ) {
    return '"createdAt" must be a valid ISO date string.';
  }
  if (raw.settings !== undefined) {
    if (!isPlainObject(raw.settings)) return '"settings" must be an object.';
    const minutes = raw.settings.timeLimitMinutes;
    if (
      minutes !== undefined &&
      minutes !== null &&
      (typeof minutes !== "number" ||
        !Number.isInteger(minutes) ||
        minutes < MIN_TIME_LIMIT_MINUTES ||
        minutes > MAX_TIME_LIMIT_MINUTES)
    ) {
      return '"settings.timeLimitMinutes" must be null or an integer between 1 and 300.';
    }
    for (const key of BOOLEAN_SETTING_KEYS) {
      const val = raw.settings[key];
      if (val !== undefined && typeof val !== "boolean") {
        return `"settings.${key}" must be a boolean.`;
      }
    }
  }
  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    return '"questions" must be a non-empty array.';
  }
  for (let i = 0; i < raw.questions.length; i += 1) {
    const err = validateQuestionItem(raw.questions[i]);
    if (err) return `Question ${i + 1}: ${err}`;
  }
  return null;
}

function resolveSafeTargetPath(publicTestsDir: string, token: string): string | null {
  fs.mkdirSync(publicTestsDir, { recursive: true });
  const realRoot = fs.realpathSync(publicTestsDir);
  const expectedFileName = `${token}.json`;
  const targetPath = path.resolve(realRoot, expectedFileName);
  const relative = path.relative(realRoot, targetPath);

  if (relative !== expectedFileName || path.isAbsolute(relative) || relative.includes(path.sep)) {
    return null;
  }

  if (fs.existsSync(targetPath)) {
    const stat = fs.lstatSync(targetPath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      return null;
    }
  }

  return targetPath;
}

export function createSaveTestMiddleware(publicTestsDir: string) {
  return function handleSaveTest(req: IncomingMessage, res: ServerResponse): void {
    if (req.method !== "POST") {
      sendJson(res, 405, { ok: false, message: "Method not allowed." });
      return;
    }

    if (!isSameOriginLocalRequest(req)) {
      sendJson(res, 403, {
        ok: false,
        message: "Forbidden: dev save endpoint only accepts same-origin localhost requests.",
      });
      return;
    }

    if (!isJsonContentType(req.headers["content-type"])) {
      sendJson(res, 415, {
        ok: false,
        message: "Unsupported Media Type: expected application/json.",
      });
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;

    req.on("error", () => {
      aborted = true;
      if (!res.writableEnded) {
        sendJson(res, 400, { ok: false, message: "Request stream error." });
      }
    });

    req.on("data", (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        aborted = true;
        sendJson(res, 413, { ok: false, message: "Payload exceeds 1MB limit." });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (aborted || res.writableEnded) return;

      let payload: { token?: unknown; content?: unknown };
      try {
        payload = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
          token?: unknown;
          content?: unknown;
        };
      } catch {
        sendJson(res, 400, { ok: false, message: "Malformed JSON request body." });
        return;
      }

      if (!isPlainObject(payload) || typeof payload.token !== "string" || !TOKEN_REGEX.test(payload.token)) {
        sendJson(res, 400, { ok: false, message: "Invalid test token." });
        return;
      }

      if (typeof payload.content !== "string" || payload.content.trim().length === 0) {
        sendJson(res, 400, { ok: false, message: "Missing serialized test JSON content." });
        return;
      }

      let parsedTest: unknown;
      try {
        parsedTest = JSON.parse(payload.content);
      } catch {
        sendJson(res, 400, { ok: false, message: "Serialized test content is not valid JSON." });
        return;
      }

      const validationError = validateSerializedTest(parsedTest, payload.token);
      if (validationError) {
        sendJson(res, 400, { ok: false, message: validationError });
        return;
      }

      try {
        const targetPath = resolveSafeTargetPath(publicTestsDir, payload.token);
        if (!targetPath) {
          sendJson(res, 400, { ok: false, message: "Target path rejected by safety check." });
          return;
        }

        fs.writeFileSync(targetPath, payload.content, "utf8");
        sendJson(res, 200, {
          ok: true,
          token: payload.token,
          filePath: `workspace/public/tests/${payload.token}.json`,
        });
      } catch {
        sendJson(res, 500, { ok: false, message: "Failed to write test file to disk." });
      }
    });
  };
}
