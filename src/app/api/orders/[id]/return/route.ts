import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDeliveredAt, isWithinReturnWindow } from "@/lib/orders";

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
    const { reason, comments } = await req.json();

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

    if (order.status !== "DELIVERED") {
      return NextResponse.json(
        { error: `Returns are only applicable on delivered orders. Current status is ${order.status}.` },
        { status: 400 }
      );
    }

    // Verify 7-day window
    const deliveredAt = await getDeliveredAt(order.id, order.updatedAt);
    if (!isWithinReturnWindow(deliveredAt)) {
      return NextResponse.json(
        { error: "The 7-day return window for this order has elapsed." },
        { status: 400 }
      );
    }

    const [returnRequest] = await prisma.$transaction([
      prisma.returnRefundRequest.create({
        data: {
          orderId: order.id,
          userId: order.userId,
          reason: reason || "Customer initiated return",
          comments: comments || null,
          refundAmount: order.total,
          status: "REQUESTED",
        },
      }),
      prisma.order.update({
        where: { id: order.id },
        data: {
          status: "RETURN_REQUESTED",
          returnReason: reason,
        },
      }),
      prisma.shipmentEvent.create({
        data: {
          orderId: order.id,
          status: "RETURN_REQUESTED",
          location: "Shopizo Reverse Logistics",
          description: `Return pickup registered. Reason: ${reason || "Not specified"}`,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      returnRequestId: returnRequest.id,
      message: "Return request submitted successfully. Our courier executive will arrange reverse pickup.",
    });
  } catch (err) {
    console.error("Order return error:", err);
    return NextResponse.json({ error: "Failed to submit return request" }, { status: 500 });
  }
}
