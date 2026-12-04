import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OrderStatus, Prisma } from "@/generated/prisma/client";
import { textContains } from "@/lib/textSearch";
import { CANCELLABLE_STATUSES, cancelOrderAndRestock } from "@/lib/orders";
import { refundOrderPayment } from "@/lib/payments/refunds";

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

    if (!(status in OrderStatus)) {
      return NextResponse.json({ error: `Unknown status ${status}` }, { status: 400 });
    }
    const current = await prisma.order.findUnique({
      where: { id: orderId },
      select: { status: true, paymentStatus: true, paymentMethod: true },
    });
    if (!current) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    // Unpaid online orders can't be shipped; they are paid by the customer or cancelled.
    if (current.status === "AWAITING_PAYMENT" && status !== "CANCELLED") {
      return NextResponse.json(
        { error: "This order is still awaiting online payment. It can only be cancelled." },
        { status: 409 }
      );
    }

    // Cancelling returns stock and the coupon, and refunds an online payment.
    if (status === "CANCELLED") {
      const cancelled = await cancelOrderAndRestock({
        orderId,
        reason: description || "Cancelled by Shopizo",
        location: location || "Shopizo Operations Terminal",
        description: description || "Order cancelled by Shopizo operations.",
        fromStatuses: [...CANCELLABLE_STATUSES, "CANCELLATION_REQUESTED"],
      });
      if (!cancelled) {
        return NextResponse.json(
          { error: `An order that is ${current.status} can't be cancelled.` },
          { status: 409 }
        );
      }
      const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
      return NextResponse.json({ success: true, order, message: "Order cancelled" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          status: status as OrderStatus,
          // Delivered COD orders have been paid in cash.
          paymentStatus: status === "DELIVERED" && current.paymentStatus === "PENDING" ? "PAID" : undefined,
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

    // Marking a paid online order refunded sends the money back through Razorpay.
    let order = updated;
    if (status === "REFUNDED" && current.paymentStatus === "PAID" && current.paymentMethod === "RAZORPAY") {
      await refundOrderPayment(orderId, description || "Refunded by Shopizo");
      order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    }

    return NextResponse.json({
      success: true,
      order,
      message: `Order status updated to ${status}`,
    });
  } catch (err) {
    console.error("Update order error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
