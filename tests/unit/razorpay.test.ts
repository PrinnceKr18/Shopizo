import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";
import { verifyCheckoutSignature, verifyWebhookSignature } from "@/lib/payments/razorpay";
import { razorpayEnvProblem } from "@/lib/env";

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("hex");

describe("Razorpay signatures", () => {
  const secret = "key_secret";
  const params = { orderId: "order_1", paymentId: "pay_1" };

  it("accepts the checkout signature Razorpay computes", () => {
    expect(verifyCheckoutSignature({ ...params, signature: sign("order_1|pay_1", secret) }, secret)).toBe(true);
  });

  it("rejects a signature for another payment, another secret, or garbage", () => {
    expect(verifyCheckoutSignature({ ...params, signature: sign("order_1|pay_2", secret) }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ ...params, signature: sign("order_1|pay_1", "other") }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ ...params, signature: "not-hex!" }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ ...params, signature: "" }, secret)).toBe(false);
    expect(verifyCheckoutSignature({ ...params, signature: sign("order_1|pay_1", secret) }, undefined)).toBe(false);
  });

  it("checks webhooks against the exact raw body", () => {
    const body = '{"event":"payment.captured","amount":200000}';
    const signature = sign(body, "whsec");
    expect(verifyWebhookSignature(body, signature, "whsec")).toBe(true);
    expect(verifyWebhookSignature(body.replace("200000", "100"), signature, "whsec")).toBe(false);
    expect(verifyWebhookSignature(body, null, "whsec")).toBe(false);
    expect(verifyWebhookSignature(body, signature, null)).toBe(false);
  });
});

describe("razorpayEnvProblem", () => {
  it("allows no keys (COD only) or a full test configuration", () => {
    expect(razorpayEnvProblem({})).toBeNull();
    expect(razorpayEnvProblem({ RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "s" })).toBeNull();
    expect(razorpayEnvProblem({ RAZORPAY_KEY_ID: "rzp_live_x", RAZORPAY_KEY_SECRET: "s", NODE_ENV: "production" })).toBeNull();
  });

  it("catches half a configuration, a malformed key and live keys outside production", () => {
    expect(razorpayEnvProblem({ RAZORPAY_KEY_ID: "rzp_test_x" })).toMatch(/both/);
    expect(razorpayEnvProblem({ RAZORPAY_KEY_SECRET: "s" })).toMatch(/both/);
    expect(razorpayEnvProblem({ RAZORPAY_KEY_ID: "abc", RAZORPAY_KEY_SECRET: "s" })).toMatch(/rzp_test_/);
    expect(razorpayEnvProblem({ RAZORPAY_KEY_ID: "rzp_live_x", RAZORPAY_KEY_SECRET: "s", NODE_ENV: "development" })).toMatch(/live key/);
  });
});
