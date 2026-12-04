/**
 * Server configuration checks. Run once at server startup (src/instrumentation.ts) so a
 * misconfigured deployment fails immediately instead of serving requests insecurely.
 */

// Secrets that have appeared in this repo's docs or old code. Anyone can read them, so
// tokens signed with them could be forged.
const PUBLISHED_SECRETS = new Set([
  "shopizo-super-secret-session-token-key-2025",
  "shopizo-secret-key-2025-fallback",
  "test-only-secret",
]);

const MIN_SECRET_LENGTH = 32;

/** Returns why the JWT secret is unsafe, or null if it is fine. */
export function jwtSecretProblem(secret: string | undefined, nodeEnv = process.env.NODE_ENV): string | null {
  if (!secret) return "JWT_SECRET is not set.";
  if (nodeEnv === "test") return null; // tests use a fixed throwaway secret
  if (secret.length < MIN_SECRET_LENGTH) return `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`;
  if (PUBLISHED_SECRETS.has(secret)) return "JWT_SECRET is a publicly known example value.";
  return null;
}

const HOW_TO_FIX =
  'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64\'))" and put it in .env';

/** The JWT signing secret. Throws if it is missing or unsafe. */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  const problem = jwtSecretProblem(secret);
  if (problem) throw new Error(`${problem} ${HOW_TO_FIX}`);
  return secret!;
}

/** Razorpay is optional (without it checkout offers COD only), but half a configuration is a mistake. */
export function razorpayEnvProblem(env: Record<string, string | undefined> = process.env): string | null {
  const id = env.RAZORPAY_KEY_ID;
  const secret = env.RAZORPAY_KEY_SECRET;
  if (!!id !== !!secret) return "Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or neither (COD only).";
  if (id && !/^rzp_(test|live)_/.test(id)) return "RAZORPAY_KEY_ID should start with rzp_test_ or rzp_live_.";
  if (id?.startsWith("rzp_live_") && env.NODE_ENV !== "production") {
    return "RAZORPAY_KEY_ID is a live key outside production. Use a rzp_test_ key for development.";
  }
  return null;
}

/** Throws with every problem found. Called once when the server starts. */
export function assertServerEnv() {
  const problems: string[] = [];
  const jwt = jwtSecretProblem(process.env.JWT_SECRET);
  if (jwt) problems.push(`${jwt} ${HOW_TO_FIX}`);
  if (!process.env.DATABASE_URL) problems.push("DATABASE_URL is not set. See .env.example.");
  const razorpay = razorpayEnvProblem();
  if (razorpay) problems.push(razorpay);
  if (process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_WEBHOOK_SECRET) {
    console.warn(
      "RAZORPAY_WEBHOOK_SECRET is not set: payments are still confirmed when the customer returns to the site, " +
        "and by the payment sweep, but not when they close the browser mid-payment."
    );
  }
  if (problems.length) {
    throw new Error(`Shopizo cannot start:\n- ${problems.join("\n- ")}`);
  }
}
