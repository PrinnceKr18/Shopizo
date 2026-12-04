import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma, TicketPriority, TicketStatus } from "@/generated/prisma/client";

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

    const ticket = await prisma.supportTicket.findFirst({
      where: {
        OR: [{ id }, { ticketNumber: id }],
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        order: {
          include: {
            items: true,
            shipmentEvents: { orderBy: { timestamp: "desc" } },
          },
        },
        messages: {
          include: {
            sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    // Role check
    if (user.role === "CUSTOMER" && ticket.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Filter out internal notes if viewer is a regular customer
    const filteredMessages = ticket.messages.filter((msg) => {
      if (user.role === "CUSTOMER" && msg.isInternalNote) {
        return false;
      }
      return true;
    });

    return NextResponse.json({
      ticket: {
        ...ticket,
        messages: filteredMessages,
      },
    });
  } catch (err) {
    console.error("Ticket detail error:", err);
    return NextResponse.json({ error: "Failed to load ticket" }, { status: 500 });
  }
}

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
    const { message, isInternalNote = false } = await req.json();

    if (!message || !message.trim()) {
      return NextResponse.json({ error: "Message content is required" }, { status: 400 });
    }

    const ticket = await prisma.supportTicket.findFirst({
      where: { OR: [{ id }, { ticketNumber: id }] },
    });

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (user.role === "CUSTOMER" && ticket.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Customers cannot post internal notes
    const actualIsInternal = user.role !== "CUSTOMER" ? !!isInternalNote : false;

    const newMessage = await prisma.supportMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: user.id,
        senderRole: user.role,
        message: message.trim(),
        isInternalNote: actualIsInternal,
      },
      include: {
        sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
      },
    });

    // If staff replies to customer, update status to IN_PROGRESS or WAITING_ON_CUSTOMER
    let nextStatus = ticket.status;
    if (user.role !== "CUSTOMER" && !actualIsInternal && ticket.status === "OPEN") {
      nextStatus = "IN_PROGRESS";
    }

    await prisma.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: nextStatus,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: newMessage,
    });
  } catch (err) {
    console.error("Post reply error:", err);
    return NextResponse.json({ error: "Failed to post message" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || user.role === "CUSTOMER") {
      return NextResponse.json({ error: "Forbidden: Staff or Admin role required" }, { status: 403 });
    }

    const { id } = await params;
    const { status, priority, assignedToId } = await req.json();

    const data: Prisma.SupportTicketUncheckedUpdateInput = {};
    if (status && status in TicketStatus) data.status = status as TicketStatus;
    if (priority && priority in TicketPriority) data.priority = priority as TicketPriority;
    if (assignedToId !== undefined) data.assignedToId = assignedToId || null;

    const updated = await prisma.supportTicket.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      success: true,
      ticket: updated,
      message: "Ticket updated successfully",
    });
  } catch (err) {
    console.error("Update ticket error:", err);
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 500 });
  }
}
