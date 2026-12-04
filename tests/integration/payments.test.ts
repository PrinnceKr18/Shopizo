import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { POST as placeOrder } from "@/app/api/orders/route";
import { POST as cancelOrder } from "@/app/api/orders/[id]/cancel/route";
import { POST as payNow } from "@/app/api/orders/[id]/pay/route";
import { POST as verifyPayment } from "@/app/api/payments/razorpay/verify/route";
import { POST as webhook } from "@/app/api/payments/razorpay/webhook/route";
import { razorpay, RazorpayError, type RazorpayPayment } from "@/lib/payments/razorpay";
import { PAYMENT_WINDOW_MS, sweepPayments } from "@/lib/payments/service";
import { address, createCatalog, createCoupon, createUser, request, resetDb } from "../helpers/fixtures";
import type { Role } from "@/generated/prisma/client";

type TestUser = { id: string; email: string; role: Role };

const KEY_SECRET = "test_key_secret_for_payments";
const WEBHOOK_SECRET = "test_webhook_secret_for_payments";
const hmac = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("hex");

// A fake Razorpay: orders it created and payments "made" on them.
let seq = 0;
const gatewayPayments = new Map<string, RazorpayPayment>();
const gw = {
  createOrder: () => vi.spyOn(razorpay, "createOrder"),
  refund: () => vi.spyOn(razorpay, "refundPayment"),
  orderPayments: () => vi.spyOn(razorpay, "fetchOrderPayments"),
  capture: () => vi.spyOn(razorpay, "capturePayment"),
};

function pay(gatewayOrderId: string, amount: number, status: RazorpayPayment["status"] = "captured") {
  const payment: RazorpayPayment = { id: `pay_${++seq}`, order_id: gatewayOrderId, amount, currency: "INR", status, method: "upi" };
  gatewayPayments.set(payment.id, payment);
  return payment;
}

beforeEach(async () => {
  await resetDb();
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_shopizo");
  vi.stubEnv("RAZORPAY_KEY_SECRET", KEY_SECRET);
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", WEBHOOK_SECRET);
  gatewayPayments.clear();

  gw.createOrder().mockImplementation(async ({ amount, receipt }) => ({
    id: `order_${++seq}`, amount, currency: "INR", receipt, status: "created",
  }));
  vi.spyOn(razorpay, "fetchPayment").mockImplementation(async (id) => {
    const p = gatewayPayments.get(id);
    if (!p) throw new RazorpayError("not found", 400);
    return p;
  });
  gw.capture().mockImplementation(async (id) => ({ ...gatewayPayments.get(id)!, status: "captured" }));
  gw.orderPayments().mockImplementation(async (orderId) => [...gatewayPayments.values()].filter((p) => p.order_id === orderId));
  gw.refund().mockImplementation(async (paymentId, _notes, amount) => ({
    id: `rfnd_${++seq}`, payment_id: paymentId, amount: amount ?? 0, status: "processed",
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

/** A customer with 2 × ₹1,000 headphones (variant) in the cart: ₹2,000, free shipping. */
async function shopper(email = "a@test.com") {
  const user = await createUser(email);
  if ((await prisma.product.count()) === 0) await createCatalog();
  const product = await prisma.product.findFirstOrThrow();
  const variant = await prisma.productVariant.findFirstOrThrow();
  await prisma.cartItem.create({ data: { userId: user.id, productId: product.id, variantId: variant.id, quantity: 2 } });
  return { user, product, variant };
}

async function checkoutOnline(user: TestUser, couponCode?: string, paymentMethod = "RAZORPAY") {
  const res = await placeOrder(
    request("/api/orders", { method: "POST", user, body: { address, paymentMethod, couponCode } })
  );
  return { status: res.status, data: await res.json() };
}

async function verify(user: TestUser, payment: RazorpayPayment, signature?: string) {
  const res = await verifyPayment(
    request("/api/payments/razorpay/verify", {
      method: "POST",
      user,
      body: {
        razorpay_order_id: payment.order_id,
        razorpay_payment_id: payment.id,
        razorpay_signature: signature ?? hmac(`${payment.order_id}|${payment.id}`, KEY_SECRET),
      },
    })
  );
  return { status: res.status, data: await res.json() };
}

async function sendWebhook(event: string, payment: RazorpayPayment, signature?: string) {
  const raw = JSON.stringify({ event, payload: { payment: { entity: payment } } });
  return webhook(
    new Request("http://localhost/api/payments/razorpay/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Razorpay-Signature": signature ?? hmac(raw, WEBHOOK_SECRET) },
      body: raw,
    })
  );
}

const stockOf = async (productId: string, variantId: string) => ({
  product: (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).stock,
  variant: (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock,
});
const orderOf = (id: string) =>
  prisma.order.findUniqueOrThrow({ where: { id }, include: { payments: true, shipmentEvents: true } });

describe("online payment (Razorpay)", () => {
  it("holds stock and keeps the cart while the order awaits payment", async () => {
    const { user, product, variant } = await shopper();

    const { status, data } = await checkoutOnline(user);

    expect(status).toBe(200);
    expect(data.status).toBe("AWAITING_PAYMENT");
    expect(data.payment).toMatchObject({ key: "rzp_test_shopizo", amount: 200000, currency: "INR", order_id: expect.stringMatching(/^order_/) });
    expect(JSON.stringify(data)).not.toContain(KEY_SECRET);
    expect(razorpay.createOrder).toHaveBeenCalledWith(expect.objectContaining({ amount: 200000, receipt: data.orderNumber }));

    const order = await orderOf(data.orderId);
    expect(order.status).toBe("AWAITING_PAYMENT");
    expect(order.paymentStatus).toBe("PENDING");
    expect(order.paymentDueAt!.getTime() - Date.now()).toBeGreaterThan(PAYMENT_WINDOW_MS - 60_000);
    expect(order.payments[0].gatewayOrderId).toBe(data.payment.order_id);
    expect(order.shipmentEvents).toHaveLength(0);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 8, variant: 3 });
    expect(await prisma.cartItem.count({ where: { userId: user.id } })).toBe(1);
  });

  it("confirms the order when the browser reports a correctly signed payment", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    // Something added to the cart after checkout must survive the payment.
    const other = await prisma.product.create({
      data: { ...(await prisma.product.findFirstOrThrow({ select: { categoryId: true } })), name: "Cable", slug: "cable", description: "-", price: 50000, brand: "B", sku: "CBL", images: "[]", specifications: "{}", tags: "" },
    });
    await prisma.cartItem.create({ data: { userId: user.id, productId: other.id, quantity: 1 } });
    const payment = pay(data.payment.order_id, 200000);

    const first = await verify(user, payment);
    const again = await verify(user, payment);

    expect(first).toEqual({ status: 200, data: { status: "paid", orderId: data.orderId, orderNumber: data.orderNumber } });
    expect(again.status).toBe(200);
    const order = await orderOf(data.orderId);
    expect(order.status).toBe("CONFIRMED");
    expect(order.paymentStatus).toBe("PAID");
    expect(order.paymentDueAt).toBeNull();
    expect(order.payments[0]).toMatchObject({ status: "PAID", gatewayPaymentId: payment.id });
    expect(order.shipmentEvents.filter((e) => e.status === "CONFIRMED")).toHaveLength(1);
    const cart = await prisma.cartItem.findMany({ where: { userId: user.id } });
    expect(cart.map((c) => c.productId)).toEqual([other.id]);
  });

  it("rejects a forged signature without asking Razorpay or changing the order", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    const payment = pay(data.payment.order_id, 200000);

    const { status } = await verify(user, payment, hmac(`${payment.order_id}|${payment.id}`, "wrong-secret"));

    expect(status).toBe(400);
    expect(razorpay.fetchPayment).not.toHaveBeenCalled();
    expect((await orderOf(data.orderId)).status).toBe("AWAITING_PAYMENT");
  });

  it("won't let one customer confirm another customer's order", async () => {
    const { user } = await shopper();
    const intruder = await createUser("b@test.com");
    const { data } = await checkoutOnline(user);
    const payment = pay(data.payment.order_id, 200000);

    const { status } = await verify(intruder, payment);

    expect(status).toBe(404);
    expect((await orderOf(data.orderId)).status).toBe("AWAITING_PAYMENT");
  });

  it("refuses a payment whose amount doesn't match the order", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    const payment = pay(data.payment.order_id, 100);

    const { status } = await verify(user, payment);

    expect(status).toBe(400);
    expect((await orderOf(data.orderId)).paymentStatus).toBe("PENDING");
  });

  it("captures an authorised payment when the account captures manually", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    const payment = pay(data.payment.order_id, 200000, "authorized");

    const { status } = await verify(user, payment);

    expect(status).toBe(200);
    expect(razorpay.capturePayment).toHaveBeenCalledWith(payment.id, 200000);
    expect((await orderOf(data.orderId)).paymentStatus).toBe("PAID");
  });

  it("confirms from a signed webhook, and replays change nothing", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    const payment = pay(data.payment.order_id, 200000);

    const first = await sendWebhook("payment.captured", payment);
    const replay = await sendWebhook("order.paid", payment);
    const browser = await verify(user, payment); // the browser callback arriving last

    expect([first.status, replay.status, browser.status]).toEqual([200, 200, 200]);
    const order = await orderOf(data.orderId);
    expect(order.status).toBe("CONFIRMED");
    expect(order.shipmentEvents.filter((e) => e.status === "CONFIRMED")).toHaveLength(1);
    expect(razorpay.refundPayment).not.toHaveBeenCalled();
  });

  it("rejects webhooks with a bad signature, and refuses them all when no secret is set", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    const payment = pay(data.payment.order_id, 200000);

    expect((await sendWebhook("payment.captured", payment, "00".repeat(32))).status).toBe(400);
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");
    expect((await sendWebhook("payment.captured", payment)).status).toBe(503);
    expect((await orderOf(data.orderId)).status).toBe("AWAITING_PAYMENT");
  });

  it("records a failed attempt and leaves the order open for another try", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    const failed = { ...pay(data.payment.order_id, 200000, "failed"), error_description: "Card declined" };

    expect((await sendWebhook("payment.failed", failed)).status).toBe(200);

    const order = await orderOf(data.orderId);
    expect(order.status).toBe("AWAITING_PAYMENT");
    expect(order.payments[0].paymentGatewayData).toContain("Card declined");
  });

  it("'Pay now' reuses the same Razorpay order, for the owner only", async () => {
    const { user } = await shopper();
    const intruder = await createUser("b@test.com");
    const { data } = await checkoutOnline(user);

    const ctx = { params: Promise.resolve({ id: data.orderNumber }) };
    const mine = await payNow(request(`/api/orders/${data.orderNumber}/pay`, { method: "POST", user }), ctx);
    const theirs = await payNow(request(`/api/orders/${data.orderNumber}/pay`, { method: "POST", user: intruder }), {
      params: Promise.resolve({ id: data.orderNumber }),
    });

    expect(mine.status).toBe(200);
    expect((await mine.json()).payment.order_id).toBe(data.payment.order_id);
    expect(razorpay.createOrder).toHaveBeenCalledTimes(1);
    expect(theirs.status).toBe(404);
  });
});

describe("unpaid orders and refunds", () => {
  const afterWindow = () => new Date(Date.now() + PAYMENT_WINDOW_MS + 60_000);

  it("cancels orders left unpaid, returning stock and the coupon", async () => {
    await createCatalog();
    const coupon = await createCoupon();
    const { user, product, variant } = await shopper();
    const { data } = await checkoutOnline(user, "SAVE10");
    expect((await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } })).usedCount).toBe(1);

    expect(await sweepPayments({ now: new Date() })).toEqual({ confirmed: 0, expired: 0, refunded: 0 });
    expect(await sweepPayments({ now: afterWindow() })).toEqual({ confirmed: 0, expired: 1, refunded: 0 });

    const order = await orderOf(data.orderId);
    expect(order.status).toBe("CANCELLED");
    expect(order.paymentStatus).toBe("PENDING");
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 10, variant: 5 });
    expect((await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } })).usedCount).toBe(0);
  });

  it("confirms instead of cancelling when Razorpay shows the order was paid", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    pay(data.payment.order_id, 200000); // paid, but neither confirmation reached us

    expect(await sweepPayments({ now: afterWindow() })).toMatchObject({ confirmed: 1, expired: 0 });
    expect((await orderOf(data.orderId)).status).toBe("CONFIRMED");
  });

  it("leaves the order alone when Razorpay can't be reached", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    gw.orderPayments().mockRejectedValue(new Error("network down"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await sweepPayments({ now: afterWindow() })).toMatchObject({ expired: 0 });
    expect((await orderOf(data.orderId)).status).toBe("AWAITING_PAYMENT");
    quiet.mockRestore();
  });

  it("refunds in full a payment that arrives after the order expired", async () => {
    const { user, product, variant } = await shopper();
    const { data } = await checkoutOnline(user);
    await sweepPayments({ now: afterWindow() });
    const late = pay(data.payment.order_id, 200000);

    expect((await sendWebhook("payment.captured", late)).status).toBe(200);
    const browser = await verify(user, late);

    expect(browser.status).toBe(409);
    expect(browser.data.status).toBe("refunded");
    expect(razorpay.refundPayment).toHaveBeenCalledTimes(1);
    expect(razorpay.refundPayment).toHaveBeenCalledWith(late.id, expect.any(Object));
    const order = await orderOf(data.orderId);
    expect(order.status).toBe("CANCELLED");
    expect(order.paymentStatus).toBe("REFUNDED");
    expect(order.payments[0]).toMatchObject({ status: "REFUNDED", gatewayPaymentId: late.id });
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 10, variant: 5 });
  });

  it("refunds through Razorpay when a paid order is cancelled", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    const payment = pay(data.payment.order_id, 200000);
    await verify(user, payment);

    const res = await cancelOrder(
      request(`/api/orders/${data.orderId}/cancel`, { method: "POST", user, body: { reason: "Changed my mind" } }),
      { params: Promise.resolve({ id: data.orderId }) }
    );

    expect(res.status).toBe(200);
    expect(razorpay.refundPayment).toHaveBeenCalledWith(payment.id, expect.objectContaining({ reason: "Changed my mind" }));
    const order = await orderOf(data.orderId);
    expect(order.status).toBe("CANCELLED");
    expect(order.paymentStatus).toBe("REFUNDED");
    expect(order.payments[0].gatewayRefundId).toMatch(/^rfnd_/);
  });

  it("keeps a refused refund owed and retries it in the sweep", async () => {
    const { user } = await shopper();
    const { data } = await checkoutOnline(user);
    await verify(user, pay(data.payment.order_id, 200000));
    gw.refund().mockRejectedValueOnce(new RazorpayError("gateway timeout", 502));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    await cancelOrder(
      request(`/api/orders/${data.orderId}/cancel`, { method: "POST", user, body: {} }),
      { params: Promise.resolve({ id: data.orderId }) }
    );
    expect((await orderOf(data.orderId)).paymentStatus).toBe("PAID"); // still owed, not falsely "refunded"

    expect(await sweepPayments()).toMatchObject({ refunded: 1 });
    expect((await orderOf(data.orderId)).paymentStatus).toBe("REFUNDED");
    quiet.mockRestore();
  });

  it("cancels the order and frees the stock if Razorpay can't create its order", async () => {
    const { user, product, variant } = await shopper();
    gw.createOrder().mockRejectedValue(new RazorpayError("server error", 500));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    const { status } = await checkoutOnline(user);

    expect(status).toBe(502);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 10, variant: 5 });
    expect(await prisma.order.findFirstOrThrow()).toMatchObject({ status: "CANCELLED" });
    expect(await prisma.cartItem.count({ where: { userId: user.id } })).toBe(1);
    quiet.mockRestore();
  });

  it("no longer accepts the old free test card, and needs keys for online payment", async () => {
    const { user } = await shopper();

    expect((await checkoutOnline(user, undefined, "CARD_TEST")).status).toBe(400);
    vi.stubEnv("RAZORPAY_KEY_ID", "");
    const noKeys = await checkoutOnline(user);
    expect(noKeys.status).toBe(400);
    expect(noKeys.data.error).toMatch(/Cash on Delivery/);
    expect(await prisma.order.count()).toBe(0);
  });
});
