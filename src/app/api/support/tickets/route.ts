import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientIp, RULES } from "@/lib/rateLimit";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateTicketNumber, withUniqueRetry } from "@/lib/ids";
import { Prisma, TicketPriority, TicketStatus } from "@/generated/prisma/client";
import { textContains } from "@/lib/textSearch";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const priority = searchParams.get("priority");
    const search = searchParams.get("search");

    const where: Prisma.SupportTicketWhereInput = {};

    // Customer can only see their own tickets
    if (user.role === "CUSTOMER") {
      where.userId = user.id;
    }

    // Unknown filter values are ignored rather than sent to the database
    if (status && status in TicketStatus) {
      where.status = status as TicketStatus;
    }

    if (priority && priority in TicketPriority) {
      where.priority = priority as TicketPriority;
    }

    if (search) {
      where.OR = [
        { ticketNumber: textContains(search) },
        { customerName: textContains(search) },
        { customerEmail: textContains(search) },
        { subject: textContains(search) },
      ];
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        order: { select: { id: true, orderNumber: true, total: true, status: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ tickets });
  } catch (err) {
    console.error("Tickets GET error:", err);
    return NextResponse.json({ error: "Failed to fetch tickets" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    const body = await req.json();

    const limited = checkRateLimit(RULES.tickets, user?.id ?? clientIp(req));
    if (limited) return limited;
    const {
      customerName,
      customerEmail,
      category = "GENERAL",
      priority = "MEDIUM",
      subject,
      message,
      orderNumber,
    } = body;

    if (!subject || !message) {
      return NextResponse.json(
        { error: "Subject and message are required" },
        { status: 400 }
      );
    }

    let orderId: string | undefined;
    if (orderNumber) {
      const ord = await prisma.order.findUnique({
        where: { orderNumber: orderNumber.trim().toUpperCase() },
      });
      if (ord) orderId = ord.id;
    }

    const ticket = await withUniqueRetry(() => prisma.supportTicket.create({
      data: {
        ticketNumber: generateTicketNumber(),
        userId: user?.id || null,
        customerName: customerName || user?.name || "Customer",
        customerEmail: customerEmail || user?.email || "customer@example.com",
        orderId: orderId || null,
        category: category.toUpperCase(),
        priority: priority as TicketPriority,
        status: "OPEN",
        subject,
        messages: {
          create: [
            {
              senderId: user?.id || null,
              senderRole: user ? user.role : "CUSTOMER",
              message,
            },
          ],
        },
      },
    }));

    return NextResponse.json({
      success: true,
      ticket,
      message: `Support ticket #${ticket.ticketNumber} created successfully.`,
    });
  } catch (err) {
    console.error("Ticket POST error:", err);
    return NextResponse.json({ error: "Failed to create support ticket" }, { status: 500 });
  }
}
