import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, RULES } from "@/lib/rateLimit";
import { PaymentUnavailableError, startOnlinePayment } from "@/lib/payments/service";

export const dynamic = "force-dynamic";

/** "Pay now" for an order still awaiting payment: returns the Razorpay Checkout options again. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const limited = checkRateLimit(RULES.payment, user.id);
    if (limited) return limited;

    const { id } = await params;
    const order = await prisma.order.findFirst({
      where: { OR: [{ id }, { orderNumber: id }], userId: user.id },
      select: { id: true },
    });
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const payment = await startOnlinePayment(order.id);
    return NextResponse.json({ payment });
  } catch (err) {
    if (err instanceof PaymentUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("Pay now error:", err);
    return NextResponse.json({ error: "We couldn't start the payment. Please try again." }, { status: 502 });
  }
}
