import { NextRequest, NextResponse } from "next/server";

/**
 * Fixed-window rate limiter.
 *
 * The default store is in-memory: correct for a single server process (local dev, one
 * container). With several instances or serverless, each instance counts separately, so
 * swap in a shared store (e.g. Redis/Upstash) implementing RateLimitStore.
 */
export interface RateLimitStore {
  /** Increments the counter for `key` and returns the new count and when the window resets. */
  hit(key: string, windowMs: number, now: number): { count: number; resetAt: number };
}

export class MemoryStore implements RateLimitStore {
  private buckets = new Map<string, { count: number; resetAt: number }>();

  hit(key: string, windowMs: number, now: number) {
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count++;
    if (this.buckets.size > 10_000) this.sweep(now);
    return { count: bucket.count, resetAt: bucket.resetAt };
  }

  private sweep(now: number) {
    for (const [key, bucket] of this.buckets) if (bucket.resetAt <= now) this.buckets.delete(key);
  }
}

export interface LimitRule {
  /** Name of the rule, part of the key, e.g. "login". */
  name: string;
  limit: number;
  windowMs: number;
}

// Shared across hot reloads in development.
const globalForLimiter = globalThis as unknown as { shopizoRateLimitStore?: RateLimitStore };
const defaultStore: RateLimitStore = (globalForLimiter.shopizoRateLimitStore ??= new MemoryStore());

/** Client IP. Behind a proxy/CDN, make sure it sets x-forwarded-for (first entry = client). */
export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "unknown";
}

/**
 * Returns a 429 response if `identity` has exceeded the rule, or null if the request may proceed.
 * Usage: `const limited = checkRateLimit(RULES.login, clientIp(req)); if (limited) return limited;`
 */
export function checkRateLimit(
  rule: LimitRule,
  identity: string,
  store: RateLimitStore = defaultStore,
  now: number = Date.now()
): NextResponse | null {
  if (process.env.RATE_LIMIT_DISABLED === "1") return null;

  const { count, resetAt } = store.hit(`${rule.name}:${identity}`, rule.windowMs, now);
  if (count <= rule.limit) return null;

  const retryAfter = Math.max(1, Math.ceil((resetAt - now) / 1000));
  return NextResponse.json(
    { error: "Too many requests. Please wait a moment and try again.", retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

const MINUTE = 60_000;

export const RULES = {
  /** Password guessing: per IP and per account. */
  loginPerIp: { name: "login-ip", limit: 20, windowMs: 15 * MINUTE },
  loginPerAccount: { name: "login-account", limit: 8, windowMs: 15 * MINUTE },
  register: { name: "register", limit: 5, windowMs: 60 * MINUTE },
  /** Protects the Groq token budget and the ticket queue. */
  chat: { name: "chat", limit: 15, windowMs: MINUTE },
  /** Stops brute-forcing coupon codes. */
  couponValidate: { name: "coupon", limit: 20, windowMs: MINUTE },
  tickets: { name: "tickets", limit: 5, windowMs: 10 * MINUTE },
  checkout: { name: "checkout", limit: 10, windowMs: MINUTE },
  /** Payment confirmation and "pay now" retries, per user. */
  payment: { name: "payment", limit: 20, windowMs: MINUTE },
} satisfies Record<string, LimitRule>;
