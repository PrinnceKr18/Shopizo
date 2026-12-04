/**
 * Online payment flow (Razorpay):
 *
 * 1. Checkout creates the order as AWAITING_PAYMENT, holding stock and the coupon until
 *    paymentDueAt, then startOnlinePayment() creates the matching Razorpay order.
 * 2. The browser opens Razorpay Checkout. On success it posts the signed result to
 *    /api/payments/razorpay/verify; Razorpay also sends a signed webhook. Both end in
 *    settlePayment(), which is idempotent, so whichever arrives second changes nothing.
 * 3. sweepPayments() cancels orders still unpaid after the window (asking Razorpay first,
 *    in case the payment went through but neither confirmation reached us), and retries
 *    refunds Razorpay refused earlier.
 *
 * A payment that arrives after its order was cancelled is recorded and refunded in full.
 */
import { cancelOrderAndRestock } from "../orders";
import { prisma } from "../prisma";
import { refundOrderPayment } from "./refunds";
import { razorpay, razorpayConfig, type RazorpayPayment } from "./razorpay";

export const PAYMENT_WINDOW_MS = 30 * 60 * 1000;
/** Razorpay's minimum charge is ₹1. */
export const MIN_ONLINE_AMOUNT = 100;

/** Options for the browser's `new Razorpay(options)`; contains nothing secret. */
export interface CheckoutOptions {
  key: string;
  amount: number;
  currency: "INR";
  name: string;
  description: string;
  order_id: string;
  /** Seconds until the order's payment window closes. */
  timeout: number;
  prefill: { name: string; email: string; contact: string };
  notes: { orderNumber: string };
  // Ours, not Razorpay's: where to go after paying.
  shopizoOrderId: string;
  orderNumber: string;
}

export class PaymentUnavailableError extends Error {}

/**
 * Creates the Razorpay order for an AWAITING_PAYMENT order (once; retries reuse it) and
 * returns the options the browser needs to open Razorpay Checkout.
 */
export async function startOnlinePayment(orderId: string): Promise<CheckoutOptions> {
  const config = razorpayConfig();
  if (!config) throw new PaymentUnavailableError("Online payment is not configured.");

  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { user: true, payments: { orderBy: { createdAt: "asc" }, take: 1 } },
  });
  const payment = order.payments[0];
  if (order.status !== "AWAITING_PAYMENT" || !payment || !order.paymentDueAt) {
    throw new PaymentUnavailableError("This order is not waiting for payment.");
  }
  const secondsLeft = Math.floor((order.paymentDueAt.getTime() - Date.now()) / 1000);
  if (secondsLeft < 60) {
    throw new PaymentUnavailableError("The payment window for this order has closed.");
  }

  let gatewayOrderId = payment.gatewayOrderId;
  if (!gatewayOrderId) {
    const created = await razorpay.createOrder({
      amount: order.total,
      receipt: order.orderNumber,
      notes: { orderId: order.id, orderNumber: order.orderNumber },
    });
    if (created.amount !== order.total) {
      throw new Error(`Razorpay order ${created.id} amount ${created.amount} != order total ${order.total}`);
    }
    gatewayOrderId = created.id;
    await prisma.payment.update({ where: { id: payment.id }, data: { gatewayOrderId } });
  }

  const address = JSON.parse(order.addressSnapshot || "{}") as { phone?: string; fullName?: string };
  return {
    key: config.keyId,
    amount: order.total,
    currency: "INR",
    name: process.env.NEXT_PUBLIC_APP_NAME || "Shopizo",
    description: `Order ${order.orderNumber}`,
    order_id: gatewayOrderId,
    timeout: secondsLeft,
    prefill: {
      name: address.fullName || order.user.name,
      email: order.user.email,
      contact: address.phone || order.user.phone || "",
    },
    notes: { orderNumber: order.orderNumber },
    shopizoOrderId: order.id,
    orderNumber: order.orderNumber,
  };
}

export type SettleResult =
  | { outcome: "paid" | "already_paid"; orderId: string; orderNumber: string }
  /** The order had been cancelled; the payment is being refunded (or the authorisation released). */
  | { outcome: "late"; orderId: string; orderNumber: string }
  | { outcome: "rejected"; reason: string };

/**
 * Applies a Razorpay payment to its order. Safe to call any number of times for the same
 * payment, from the browser callback, a webhook or the sweep.
 */
export async function settlePayment(gatewayPayment: RazorpayPayment): Promise<SettleResult> {
  let gp = gatewayPayment;
  if (!gp.order_id) return { outcome: "rejected", reason: "Payment has no Razorpay order." };

  const record = await prisma.payment.findUnique({
    where: { gatewayOrderId: gp.order_id },
    include: { order: { select: { id: true, orderNumber: true, status: true } } },
  });
  if (!record) return { outcome: "rejected", reason: "Unknown Razorpay order." };
  const ref = { orderId: record.order.id, orderNumber: record.order.orderNumber };

  if (gp.amount !== record.amount || gp.currency !== "INR") {
    console.error(
      `Payment ${gp.id} for order ${ref.orderNumber}: amount ${gp.amount} ${gp.currency} != expected ${record.amount} INR`
    );
    return { outcome: "rejected", reason: "Payment amount does not match the order." };
  }
  if (record.gatewayPaymentId === gp.id) {
    return record.status === "PAID" && record.order.status !== "CANCELLED"
      ? { outcome: "already_paid", ...ref }
      : { outcome: "late", ...ref };
  }

  if (gp.status === "authorized") {
    // The account captures manually. Capture only if the order can still take the money;
    // an uncaptured authorisation is released back to the customer by Razorpay.
    if (record.order.status !== "AWAITING_PAYMENT") return { outcome: "late", ...ref };
    gp = await razorpay.capturePayment(gp.id, record.amount);
  }
  if (gp.status !== "captured") {
    return { outcome: "rejected", reason: `Payment is ${gp.status}, not captured.` };
  }

  const gatewayData = JSON.stringify({ gateway: "razorpay", method: gp.method ?? null, settledAt: new Date().toISOString() });

  const result = await prisma.$transaction(async (tx) => {
    const confirmed = await tx.order.updateMany({
      where: { id: ref.orderId, status: "AWAITING_PAYMENT" },
      data: { status: "CONFIRMED", paymentStatus: "PAID", paymentDueAt: null },
    });

    if (confirmed.count === 1) {
      await tx.payment.update({
        where: { id: record.id },
        data: { status: "PAID", gatewayPaymentId: gp.id, paymentGatewayData: gatewayData },
      });
      await tx.shipmentEvent.create({
        data: {
          orderId: ref.orderId,
          status: "CONFIRMED",
          location: "Shopizo Central Hub, Bengaluru",
          description: "Payment received. Order confirmed and queued for packing.",
        },
      });
      // Remove what was bought from the cart; anything added since stays.
      const order = await tx.order.findUniqueOrThrow({
        where: { id: ref.orderId },
        select: { userId: true, items: { select: { productId: true, variantId: true } } },
      });
      await tx.cartItem.deleteMany({
        where: {
          userId: order.userId,
          OR: order.items.map((i) => ({ productId: i.productId, variantId: i.variantId })),
        },
      });
      return "paid" as const;
    }

    // The order is no longer awaiting payment. Either a concurrent call just confirmed it
    // with this same payment, or it was cancelled and the money must go back.
    const current = await tx.payment.findUniqueOrThrow({ where: { id: record.id } });
    if (current.gatewayPaymentId === gp.id) return current.status === "PAID" ? "already_paid" as const : "late" as const;
    if (current.gatewayPaymentId) return "extra" as const;

    await tx.payment.update({
      where: { id: record.id },
      data: { status: "PAID", gatewayPaymentId: gp.id, paymentGatewayData: gatewayData },
    });
    await tx.order.update({ where: { id: ref.orderId }, data: { paymentStatus: "PAID" } });
    await tx.shipmentEvent.create({
      data: {
        orderId: ref.orderId,
        status: "CANCELLED",
        location: "Shopizo Payments",
        description: "Payment arrived after the order was cancelled. A full refund has been started.",
      },
    });
    return "refund" as const;
  });

  if (result === "paid" || result === "already_paid") return { outcome: result, ...ref };
  if (result === "refund") {
    await refundOrderPayment(ref.orderId, "Payment received after the order was cancelled");
  } else if (result === "extra") {
    // A second captured payment on an order that is already settled.
    console.error(`Extra payment ${gp.id} on order ${ref.orderNumber}; refunding it.`);
    await razorpay
      .refundPayment(gp.id, { orderId: ref.orderId, reason: "Duplicate payment" })
      .catch((err) => console.error(`Refund of duplicate payment ${gp.id} failed; refund it from the Razorpay dashboard:`, err));
  }
  return { outcome: "late", ...ref };
}

/** Notes a failed attempt on the order's payment; the customer can still retry until it expires. */
export async function recordPaymentFailure(gp: RazorpayPayment) {
  if (!gp.order_id) return;
  await prisma.payment.updateMany({
    where: { gatewayOrderId: gp.order_id, status: "PENDING" },
    data: {
      paymentGatewayData: JSON.stringify({
        gateway: "razorpay",
        lastFailure: { paymentId: gp.id, code: gp.error_code ?? null, description: gp.error_description ?? null },
        at: new Date().toISOString(),
      }),
    },
  });
}

/**
 * Housekeeping, safe to run concurrently and as often as you like. Runs at the start of
 * every checkout and from /api/cron/payments.
 */
export async function sweepPayments(options: { now?: Date; limit?: number } = {}) {
  const now = options.now ?? new Date();
  const limit = options.limit ?? 20;
  const config = razorpayConfig();
  const summary = { confirmed: 0, expired: 0, refunded: 0 };

  const overdue = await prisma.order.findMany({
    where: { status: "AWAITING_PAYMENT", paymentDueAt: { lt: now } },
    select: { id: true, payments: { select: { gatewayOrderId: true } } },
    orderBy: { paymentDueAt: "asc" },
    take: limit,
  });

  for (const order of overdue) {
    const gatewayOrderId = order.payments.find((p) => p.gatewayOrderId)?.gatewayOrderId;
    if (config && gatewayOrderId) {
      // Before cancelling, ask Razorpay whether the customer paid after all.
      let payments: RazorpayPayment[];
      try {
        payments = await razorpay.fetchOrderPayments(gatewayOrderId);
      } catch (err) {
        console.error(`Payment sweep: could not check Razorpay order ${gatewayOrderId}; will retry:`, err);
        continue;
      }
      const paid = payments.find((p) => p.status === "captured") ?? payments.find((p) => p.status === "authorized");
      if (paid) {
        const settled = await settlePayment(paid).catch((err) => {
          console.error(`Payment sweep: settling ${paid.id} failed:`, err);
          return null;
        });
        if (settled?.outcome === "paid" || settled?.outcome === "already_paid") {
          summary.confirmed++;
          continue;
        }
        if (!settled) continue;
      }
    }

    const cancelled = await cancelOrderAndRestock({
      orderId: order.id,
      reason: "Payment was not completed in time",
      location: "Shopizo Payments",
      description: "Order cancelled because payment was not completed in time. Items returned to stock.",
      fromStatuses: ["AWAITING_PAYMENT"],
    });
    if (cancelled) summary.expired++;
  }

  if (config) {
    const owed = await prisma.order.findMany({
      where: { status: { in: ["CANCELLED", "REFUNDED"] }, paymentStatus: "PAID", paymentMethod: "RAZORPAY" },
      select: { id: true, cancellationReason: true },
      take: limit,
    });
    for (const order of owed) {
      if (await refundOrderPayment(order.id, order.cancellationReason || "Order cancelled")) summary.refunded++;
    }
  }

  return summary;
}

/** Runs the sweep without letting its failure affect the caller. */
export async function sweepPaymentsQuietly() {
  try {
    await sweepPayments();
  } catch (err) {
    console.error("Payment sweep failed:", err);
  }
}
