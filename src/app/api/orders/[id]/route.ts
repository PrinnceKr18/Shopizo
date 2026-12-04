import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseAddressSnapshot } from "@/lib/orders";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id }, { orderNumber: id }],
      },
      include: {
        items: true,
        shipmentEvents: { orderBy: { timestamp: "desc" } },
        returnRequests: true,
        payments: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Role-based access check: customer can only view own order; staff/admin can view any
    if (user.role === "CUSTOMER" && order.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const parsedAddress = parseAddressSnapshot(order.addressSnapshot);

    return NextResponse.json({
      order: {
        ...order,
        address: parsedAddress,
      },
    });
  } catch (err) {
    console.error("Order detail error:", err);
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 });
  }
}
