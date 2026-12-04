/**
 * Razorpay REST API client (https://razorpay.com/docs/api/). Server-only: it uses the key
 * secret. Calls go through the `razorpay` object so tests can replace them with vi.spyOn.
 */
import { createHmac, timingSafeEqual } from "crypto";

const API = "https://api.razorpay.com/v1";

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string | null;
}

/** The configured keys, or null when online payments are off (the store then offers COD only). */
export function razorpayConfig(): RazorpayConfig | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret, webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || null };
}

export function razorpayEnabled(): boolean {
  return razorpayConfig() !== null;
}

export class RazorpayError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string) {
    super(message);
  }
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: "created" | "attempted" | "paid";
}

export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method?: string;
  error_code?: string | null;
  error_description?: string | null;
}

export interface RazorpayRefund {
  id: string;
  payment_id: string;
  amount: number;
  status: string;
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const config = razorpayConfig();
  if (!config) throw new RazorpayError("Razorpay is not configured");
  const auth = Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64");

  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { code?: string; description?: string } };
  if (!res.ok) {
    throw new RazorpayError(
      `Razorpay ${method} ${path} failed (${res.status}): ${data.error?.description ?? "no details"}`,
      res.status,
      data.error?.code
    );
  }
  return data as T;
}

export const razorpay = {
  /** amount is in paise. receipt is our order number (max 40 chars). */
  createOrder(params: { amount: number; receipt: string; notes: Record<string, string> }) {
    return call<RazorpayOrder>("POST", "/orders", { ...params, currency: "INR" });
  },
  fetchPayment(paymentId: string) {
    return call<RazorpayPayment>("GET", `/payments/${encodeURIComponent(paymentId)}`);
  },
  /** Needed only when the Razorpay account is set to capture payments manually. */
  capturePayment(paymentId: string, amount: number) {
    return call<RazorpayPayment>("POST", `/payments/${encodeURIComponent(paymentId)}/capture`, {
      amount,
      currency: "INR",
    });
  },
  async fetchOrderPayments(orderId: string) {
    const res = await call<{ items: RazorpayPayment[] }>("GET", `/orders/${encodeURIComponent(orderId)}/payments`);
    return res.items;
  },
  /** Full refund unless amount is given. Razorpay rejects refunds above the captured amount, so a repeat can't double-refund. */
  refundPayment(paymentId: string, notes: Record<string, string>, amount?: number) {
    return call<RazorpayRefund>("POST", `/payments/${encodeURIComponent(paymentId)}/refund`, {
      ...(amount === undefined ? {} : { amount }),
      notes,
    });
  },
};

function hmacMatches(payload: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(payload).digest();
  if (!/^[0-9a-f]+$/i.test(signature)) return false;
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The signature Razorpay Checkout returns after a payment: HMAC-SHA256(order_id|payment_id, key secret). */
export function verifyCheckoutSignature(
  params: { orderId: string; paymentId: string; signature: string },
  keySecret = razorpayConfig()?.keySecret
): boolean {
  if (!keySecret || !params.signature) return false;
  return hmacMatches(`${params.orderId}|${params.paymentId}`, params.signature, keySecret);
}

/** X-Razorpay-Signature on webhooks: HMAC-SHA256 of the raw request body with the webhook secret. */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
  webhookSecret = razorpayConfig()?.webhookSecret
): boolean {
  if (!webhookSecret || !signature) return false;
  return hmacMatches(rawBody, signature, webhookSecret);
}
