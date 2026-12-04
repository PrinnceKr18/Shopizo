// Node.js-only startup checks, imported by instrumentation.ts on the Node runtime.
import { assertServerEnv } from "./lib/env";

try {
  assertServerEnv();
} catch (err) {
  console.error((err as Error).message);
  // In production, exit so the deployment visibly fails instead of answering every
  // request with a 500. In development, Next shows the error and keeps watching files.
  if (process.env.NODE_ENV === "production") process.exit(1);
  throw err;
}
