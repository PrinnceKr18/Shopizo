import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as validateCoupon } from "@/app/api/coupons/validate/route";
import { createCoupon, request, resetDb } from "../helpers/fixtures";

function fromIp(path: string, ip: string, body: unknown) {
  const req = request(path, { method: "POST", body });
  req.headers.set("x-forwarded-for", ip);
  return req;
}

describe("rate limits on real routes", () => {
  beforeEach(resetDb);

  it("locks out password guessing on one account after 8 attempts", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 9; i++) {
      // Different IPs each time: the per-account limit must still apply
      const res = await login(fromIp("/api/auth/login", `198.51.100.${i}`, { email: "victim@test.com", password: `guess${i}` }));
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(statuses[8]).toBe(429);
  });

  it("stops coupon-code brute forcing from one IP", async () => {
    await createCoupon();
    let last = 0;
    for (let i = 0; i < 21; i++) {
      const res = await validateCoupon(fromIp("/api/coupons/validate", "192.0.2.50", { code: `GUESS${i}`, subtotal: 100000 }));
      last = res.status;
    }
    expect(last).toBe(429);

    const otherIp = await validateCoupon(fromIp("/api/coupons/validate", "192.0.2.51", { code: "SAVE10", subtotal: 100000 }));
    expect(otherIp.status).toBe(200);
  });
});
