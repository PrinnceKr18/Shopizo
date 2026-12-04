import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, RULES } from "@/lib/rateLimit";
import { razorpay, verifyCheckoutSignature } from "@/lib/payments/razorpay";
import { settlePayment } from "@/lib/payments/service";

export const dynamic = "force-dynamic";

/**
 * Called by the browser after Razorpay Checkout reports success. The signature proves the
 * payment came from Razorpay for this Razorpay order; the payment itself is then fetched
 * from Razorpay so its amount and status are checked server-side, not trusted from the browser.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const limited = checkRateLimit(RULES.payment, user.id);
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const orderId = String(body.razorpay_order_id ?? "");
    const paymentId = String(body.razorpay_payment_id ?? "");
    const signature = String(body.razorpay_signature ?? "");

    if (!verifyCheckoutSignature({ orderId, paymentId, signature })) {
      return NextResponse.json({ error: "Payment could not be verified." }, { status: 400 });
    }

    const record = await prisma.payment.findUnique({
      where: { gatewayOrderId: orderId },
      select: { order: { select: { userId: true } } },
    });
    if (!record || (record.order.userId !== user.id && user.role === "CUSTOMER")) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const gatewayPayment = await razorpay.fetchPayment(paymentId);
    if (gatewayPayment.order_id !== orderId) {
      return NextResponse.json({ error: "Payment could not be verified." }, { status: 400 });
    }

    const result = await settlePayment(gatewayPayment);
    switch (result.outcome) {
      case "paid":
      case "already_paid":
        return NextResponse.json({ status: "paid", orderId: result.orderId, orderNumber: result.orderNumber });
      case "late":
        return NextResponse.json(
          {
            status: "refunded",
            orderId: result.orderId,
            orderNumber: result.orderNumber,
            error: "This order was cancelled before the payment arrived, so the full amount is being refunded.",
          },
          { status: 409 }
        );
      case "rejected":
        console.error(`Payment ${paymentId} rejected: ${result.reason}`);
        return NextResponse.json({ error: "Payment could not be confirmed. If you were charged, contact support." }, { status: 400 });
    }
  } catch (err) {
    console.error("Payment verify error:", err);
    return NextResponse.json(
      { error: "We couldn't confirm your payment yet. If you were charged, your order will update shortly." },
      { status: 502 }
    );
  }
}
