import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tsconfigPaths from "vite-tsconfig-paths";

const CONFIG_DIR = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_TESTS_DIR = path.resolve(CONFIG_DIR, 'public', 'tests');
const TOKEN_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/;
const MAX_BODY_BYTES = 1024 * 1024;

function sendJson(
  res: import('node:http').ServerResponse,
  statusCode: number,
  body: Record<string, unknown>
) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function devTeacherSavePlugin(): Plugin {
  return {
    name: 'dev-teacher-save-test',
    configureServer(server) {
      server.middlewares.use('/__dev/save-test', (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, message: 'Method not allowed.' });
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;
        let tooLarge = false;

        req.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_BODY_BYTES) {
            tooLarge = true;
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });

        req.on('close', () => {
          if (tooLarge && !res.writableEnded) {
            sendJson(res, 413, { ok: false, message: 'Payload exceeds 1MB limit.' });
          }
        });

        req.on('end', () => {
          if (tooLarge || res.writableEnded) return;

          try {
            const rawBody = Buffer.concat(chunks).toString('utf8');
            const payload = JSON.parse(rawBody) as { token?: unknown; content?: unknown };

            if (typeof payload.token !== 'string' || !TOKEN_REGEX.test(payload.token)) {
              sendJson(res, 400, { ok: false, message: 'Invalid test token.' });
              return;
            }

            if (typeof payload.content !== 'string' || payload.content.trim().length === 0) {
              sendJson(res, 400, { ok: false, message: 'Missing serialized test JSON content.' });
              return;
            }

            const parsedTest = JSON.parse(payload.content) as Record<string, unknown>;
            if (
              !parsedTest ||
              typeof parsedTest !== 'object' ||
              Array.isArray(parsedTest) ||
              parsedTest.version !== 1 ||
              parsedTest.token !== payload.token ||
              typeof parsedTest.title !== 'string' ||
              parsedTest.title.trim().length === 0 ||
              !Array.isArray(parsedTest.questions) ||
              parsedTest.questions.length === 0
            ) {
              sendJson(res, 400, {
                ok: false,
                message: 'Serialized test JSON failed server validation or token mismatch.',
              });
              return;
            }

            const targetPath = path.resolve(PUBLIC_TESTS_DIR, `${payload.token}.json`);
            if (!targetPath.startsWith(`${PUBLIC_TESTS_DIR}${path.sep}`)) {
              sendJson(res, 400, { ok: false, message: 'Target path is outside public/tests/.' });
              return;
            }

            fs.mkdirSync(PUBLIC_TESTS_DIR, { recursive: true });
            fs.writeFileSync(targetPath, payload.content, 'utf8');

            sendJson(res, 200, {
              ok: true,
              token: payload.token,
              filePath: `workspace/public/tests/${payload.token}.json`,
            });
          } catch {
            sendJson(res, 400, { ok: false, message: 'Malformed JSON request body.' });
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  build: {
    sourcemap: 'hidden',
  },
  server: {
    fs: {
      allow: ['.', '../exercise'],
    },
  },
  plugins: [
    devTeacherSavePlugin(),
    react({
      babel: {
        plugins: [
          'react-dev-locator',
        ],
      },
    }),
    tsconfigPaths()
  ],
})
