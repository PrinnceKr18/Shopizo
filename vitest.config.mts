import { defineConfig } from "vitest/config";

// Every run creates its own brand-new Postgres database (shopizo_test_<pid>_<time>) on the
// Docker server from docker-compose.yml, applies the migrations, and drops it afterwards.
// Tests never touch the development database and nothing existing is reset or wiped.
// Override the server with TEST_DATABASE_SERVER_URL (e.g. in CI).
const server = (process.env.TEST_DATABASE_SERVER_URL ?? "postgresql://shopizo:shopizo_dev_password@localhost:5434").replace(/\/+$/, "");
const testDbName = `shopizo_test_${process.pid}_${Date.now()}`;

// Read by tests/helpers/globalSetup.ts
process.env.SHOPIZO_TEST_DB_SERVER = server;
process.env.SHOPIZO_TEST_DB_NAME = testDbName;

export default defineConfig({
  resolve: { tsconfigPaths: true }, // "@/..." imports
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.eval.ts"],
    globalSetup: ["tests/helpers/globalSetup.ts"],
    // Integration tests share one database and empty it between tests; run files one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    env: {
      DATABASE_URL: `${server}/${testDbName}?schema=public`,
      JWT_SECRET: "test-only-secret",
      // The rule-based fallback is tested without a key; LLM tests inject a fake client.
      // Live evals (tests/evals) read the real key from .env themselves.
      GROQ_API_KEY: "",
      NODE_ENV: "test",
    },
  },
});
