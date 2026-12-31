import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: {
    "@": fileURLToPath(new URL("./src", import.meta.url)),
    // This package throws outside Next.js, so tests use an empty file.
    "server-only": fileURLToPath(new URL("./tests/empty.ts", import.meta.url)),
  } },
  test: { include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"] },
});
