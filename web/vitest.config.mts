import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup-env.ts"],
    include: ["src/**/*.test.ts", "prisma/**/*.test.ts"],
    // Integration tests talk to the real local/CI database. They are skipped
    // when DATABASE_URL is missing instead of failing the whole suite.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    // Test files share one PostgreSQL database. Integration files create and
    // delete fixture rows (badges, courses, users) while other files submit
    // attempts against the same tables, so files must not interleave: a badge
    // deleted mid-transaction by another file's cleanup fails the attempt with
    // an FK violation. Unit files are cheap, so serializing costs little.
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` is a bundler guard; Vitest runs in plain Node.
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
});
