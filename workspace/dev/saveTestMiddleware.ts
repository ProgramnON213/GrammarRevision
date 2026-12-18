import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { isValidTestToken, parseTestDefinition } from "../src/utils/testPackage";

const MAX_BODY_BYTES = 1024 * 1024;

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

      if (!isPlainObject(payload) || typeof payload.token !== "string" || !isValidTestToken(payload.token)) {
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

      const validated = parseTestDefinition(`${payload.token}.json`, parsedTest, payload.token);
      if ("code" in validated) {
        sendJson(res, 400, { ok: false, message: validated.message });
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
