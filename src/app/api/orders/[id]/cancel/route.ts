import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CANCELLABLE_STATUSES, cancelOrderAndRestock } from "@/lib/orders";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { reason } = await req.json();

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id }, { orderNumber: id }],
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (user.role === "CUSTOMER" && order.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const notCancellable = () =>
      NextResponse.json(
        {
          error: `Order cannot be cancelled because current status is ${order.status}. Orders in transit or delivered cannot be cancelled.`,
        },
        { status: 400 }
      );

    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      return notCancellable();
    }

    // Atomic: status change + restock + event; fails safely if the status changed meanwhile
    const cancelled = await cancelOrderAndRestock({
      orderId: order.id,
      reason: reason || "Customer requested cancellation",
      location: "Shopizo Customer Hub",
    });
    if (!cancelled) {
      return notCancellable();
    }

    return NextResponse.json({
      success: true,
      message: "Order cancelled successfully.",
    });
  } catch (err) {
    console.error("Order cancel error:", err);
    return NextResponse.json({ error: "Failed to cancel order" }, { status: 500 });
  }
}
