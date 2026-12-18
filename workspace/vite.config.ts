import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { createSaveTestMiddleware } from "./dev/saveTestMiddleware";

const CONFIG_DIR = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_TESTS_DIR = path.resolve(CONFIG_DIR, "public", "tests");

function devTeacherSavePlugin(): Plugin {
  return {
    name: "dev-teacher-save-test",
    configureServer(server) {
      server.middlewares.use("/__dev/save-test", createSaveTestMiddleware(PUBLIC_TESTS_DIR));
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: "./",
  build: {
    sourcemap: false,
  },
  server: {
    fs: {
      allow: [".", "../exercise"],
    },
  },
  plugins: [
    ...(command === "serve" ? [devTeacherSavePlugin()] : []),
    react(
      command === "serve"
        ? {
            babel: {
              plugins: ["react-dev-locator"],
            },
          }
        : undefined
    ),
    tsconfigPaths(),
  ],
}));
