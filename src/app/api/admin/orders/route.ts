import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OrderStatus, Prisma } from "@/generated/prisma/client";
import { textContains } from "@/lib/textSearch";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search");

    const where: Prisma.OrderWhereInput = {};
    // Unknown status values (including "ALL") mean no status filter
    if (status && status in OrderStatus) {
      where.status = status as OrderStatus;
    }

    if (search) {
      where.OR = [
        { orderNumber: textContains(search) },
        { user: { name: textContains(search) } },
        { user: { email: textContains(search) } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: true,
        shipmentEvents: { orderBy: { timestamp: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("Admin orders error:", err);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { orderId, status, location, description } = await req.json();

    if (!orderId || !status) {
      return NextResponse.json({ error: "Order ID and new status required" }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          status: status as OrderStatus,
          paymentStatus: status === "DELIVERED" ? "PAID" : undefined,
        },
      });

      // Automatically append a live tracking shipment event
      await tx.shipmentEvent.create({
        data: {
          orderId,
          status: status as OrderStatus,
          location: location || "Shopizo Operations Terminal",
          description: description || `Status updated to ${status} by admin operations.`,
        },
      });

      return ord;
    });

    return NextResponse.json({
      success: true,
      order: updated,
      message: `Order status updated to ${status}`,
    });
  } catch (err) {
    console.error("Update order error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
