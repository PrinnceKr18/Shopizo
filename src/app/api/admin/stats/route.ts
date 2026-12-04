import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) {
      return NextResponse.json({ error: "Forbidden: Admin or Staff role required" }, { status: 403 });
    }

    const [
      totalOrders,
      totalCustomers,
      totalProducts,
      orders,
      lowStockProducts,
      openTicketsCount,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.product.count(),
      prisma.order.findMany({
        select: {
          id: true,
          total: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.product.findMany({
        where: { stock: { lte: 20 } },
        select: { id: true, name: true, sku: true, stock: true, price: true },
        take: 5,
      }),
      prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    ]);

    // Gross sales: orders that went through. Cancelled, refunded and still-unpaid online orders don't count.
    const NOT_SALES = new Set(["CANCELLED", "REFUNDED", "AWAITING_PAYMENT"]);
    const totalSales = orders
      .filter((o) => !NOT_SALES.has(o.status))
      .reduce((sum, o) => sum + o.total, 0);

    // Orders by status
    const statusCounts: Record<string, number> = {};
    for (const ord of orders) {
      statusCounts[ord.status] = (statusCounts[ord.status] || 0) + 1;
    }

    // Revenue grouped by last 7 days for charting
    const last7DaysMap: Record<string, number> = {};
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateKey = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
      last7DaysMap[dateKey] = 0;
    }

    for (const ord of orders) {
      if (NOT_SALES.has(ord.status)) continue;
      const dateKey = new Date(ord.createdAt).toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      });
      if (last7DaysMap[dateKey] !== undefined) {
        last7DaysMap[dateKey] += Math.round(ord.total / 100); // in Rupees for chart
      }
    }

    const revenueChart = Object.entries(last7DaysMap).map(([day, amount]) => ({
      day,
      revenue: amount,
    }));

    return NextResponse.json({
      stats: {
        totalSales,
        totalOrders,
        totalCustomers,
        totalProducts,
        openTicketsCount,
        statusCounts,
        revenueChart,
        lowStockProducts,
      },
    });
  } catch (err) {
    console.error("Admin stats error:", err);
    return NextResponse.json({ error: "Failed to generate admin stats" }, { status: 500 });
  }
}
