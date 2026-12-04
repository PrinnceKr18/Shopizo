import { prisma } from "../prisma";
import { razorpay, RazorpayError } from "./razorpay";

/**
 * Refunds an order's captured Razorpay payment in full and marks the order and payment
 * REFUNDED. Returns false if there was nothing to refund or Razorpay refused; the order
 * then stays PAID and the payment sweep retries later. A repeat request can't refund
 * twice: Razorpay rejects refunds above the captured amount.
 */
export async function refundOrderPayment(orderId: string, reason: string): Promise<boolean> {
  const payment = await prisma.payment.findFirst({
    where: { orderId, method: "RAZORPAY", status: "PAID", gatewayPaymentId: { not: null } },
  });
  if (!payment?.gatewayPaymentId) return false;

  let refundId: string | null;
  try {
    const refund = await razorpay.refundPayment(payment.gatewayPaymentId, {
      orderId,
      reason: reason.slice(0, 250),
    });
    refundId = refund.id;
  } catch (err) {
    // An earlier refund may have gone through at Razorpay without being recorded here.
    if (err instanceof RazorpayError && err.status === 400) {
      const current = await razorpay.fetchPayment(payment.gatewayPaymentId).catch(() => null);
      if (current?.status !== "refunded") {
        console.error(`Refund for order ${orderId} was refused; will retry:`, err.message);
        return false;
      }
      refundId = null;
    } else {
      console.error(`Refund for order ${orderId} failed; will retry:`, err);
      return false;
    }
  }

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: { status: "REFUNDED", gatewayRefundId: refundId },
    }),
    prisma.order.update({ where: { id: orderId }, data: { paymentStatus: "REFUNDED" } }),
  ]);
  return true;
}
