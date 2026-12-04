import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { MemoryStore, checkRateLimit, clientIp } from "@/lib/rateLimit";

const rule = { name: "test", limit: 3, windowMs: 60_000 };

describe("rate limiter", () => {
  it("allows up to the limit, then returns 429 with Retry-After", async () => {
    const store = new MemoryStore();
    const t = 1_000_000;

    for (let i = 0; i < 3; i++) expect(checkRateLimit(rule, "1.2.3.4", store, t)).toBeNull();
    const blocked = checkRateLimit(rule, "1.2.3.4", store, t + 10_000);

    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("Retry-After")).toBe("50");
    expect((await blocked!.json()).error).toMatch(/Too many requests/);
  });

  it("counts each identity separately", () => {
    const store = new MemoryStore();
    for (let i = 0; i < 3; i++) checkRateLimit(rule, "attacker", store, 0);
    expect(checkRateLimit(rule, "attacker", store, 0)).not.toBeNull();
    expect(checkRateLimit(rule, "someone-else", store, 0)).toBeNull();
  });

  it("resets when the window ends", () => {
    const store = new MemoryStore();
    for (let i = 0; i < 4; i++) checkRateLimit(rule, "x", store, 0);
    expect(checkRateLimit(rule, "x", store, 60_000)).toBeNull();
  });

  it("reads the client IP from the first x-forwarded-for entry", () => {
    const req = new NextRequest("http://localhost/api", {
      headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    });
    expect(clientIp(req)).toBe("203.0.113.7");
  });
});
