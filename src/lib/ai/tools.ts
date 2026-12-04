import { prisma } from "../prisma";
import { formatPrice, formatDate } from "../utils";
import {
  CANCELLABLE_STATUSES,
  cancelOrderAndRestock,
  getDeliveredAt,
  isWithinReturnWindow,
  parseAddressSnapshot,
} from "../orders";
import { generateTicketNumber, withUniqueRetry } from "../ids";
import { SHOPIZO_POLICIES } from "./knowledgeBase";
import { Prisma, TicketPriority } from "@/generated/prisma/client";
import { textContains } from "../textSearch";

export interface ToolContext {
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
}

export async function toolSearchProducts(params: {
  query?: string;
  category?: string;
  minPrice?: number; // in rupees
  maxPrice?: number; // in rupees
  brand?: string;
}) {
  const { query, category, minPrice, maxPrice, brand } = params;

  // Build Prisma where clause
  const where: Prisma.ProductWhereInput = {};

  if (category) {
    where.category = {
      slug: textContains(category.trim()),
    };
  }

  if (brand) {
    where.brand = textContains(brand);
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {
      ...(minPrice !== undefined && { gte: Math.round(minPrice * 100) }),
      ...(maxPrice !== undefined && { lte: Math.round(maxPrice * 100) }),
    };
  }

  if (query) {
    const q = query.trim();
    const words = q.split(/\s+/).filter((w) => w.length > 2);
    const anyField = (term: string): Prisma.ProductWhereInput[] => [
      { name: textContains(term) },
      { description: textContains(term) },
      { tags: textContains(term) },
      { brand: textContains(term) },
    ];
    const orConditions = anyField(q);

    for (const w of words) {
      orConditions.push(...anyField(w));
      if (/^(headphone|earphone|earbud)/i.test(w)) {
        orConditions.push(
          { tags: textContains("audio") },
          { tags: textContains("wireless") },
          { tags: textContains("earbuds") }
        );
      }
    }

    where.OR = orConditions;
  }

  const products = await prisma.product.findMany({
    where,
    take: 6,
    include: {
      category: { select: { name: true, slug: true } },
      variants: { select: { id: true, name: true, price: true, stock: true } },
    },
    orderBy: [{ rating: "desc" }, { reviewCount: "desc" }],
  });

  return products.map((p) => {
    let imagesArr: string[] = [];
    try {
      imagesArr = JSON.parse(p.images);
    } catch {
      imagesArr = [];
    }

    let specsObj: Record<string, string> = {};
    try {
      specsObj = JSON.parse(p.specifications);
    } catch {
      specsObj = {};
    }

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      brand: p.brand,
      category: p.category.name,
      price: p.price,
      formattedPrice: formatPrice(p.price),
      compareAtPrice: p.compareAtPrice ? formatPrice(p.compareAtPrice) : null,
      discountPercent: p.discountPercent,
      rating: p.rating,
      reviewCount: p.reviewCount,
      stock: p.stock,
      image: imagesArr[0] || "",
      specifications: specsObj,
      productUrl: `/products/${p.slug}`,
    };
  });
}

export async function toolGetOrderTracking(
  params: { orderNumber: string },
  context: ToolContext
) {
  const { orderNumber } = params;
  const cleanOrderNum = orderNumber.trim().toUpperCase();

  const order = await prisma.order.findUnique({
    where: { orderNumber: cleanOrderNum },
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: true,
      shipmentEvents: { orderBy: { timestamp: "desc" } },
    },
  });

  if (!order) {
    return {
      found: false as const,
      message: `No order found matching "${orderNumber}". Please check the order ID (format example: SHP-2025-9821).`,
    };
  }

  // Authorization check: if customer is logged in, ensure it belongs to them
  if (context.userId && order.userId !== context.userId) {
    return {
      found: false as const,
      message: "For privacy and security, this order belongs to a different account. You can only view orders under your verified account.",
    };
  }

  // If user is guest/unauthenticated, prompt to log in or verify email
  if (!context.userId && (!context.userEmail || context.userEmail.toLowerCase() !== order.user.email.toLowerCase())) {
    return {
      found: true as const,
      requiresAuth: true as const,
      orderNumber: order.orderNumber,
      message: `Order #${order.orderNumber} is registered under customer email (${order.user.email.slice(0, 3)}***@***). Please sign in to view tracking events and full details.`,
    };
  }

  const parsedAddress = parseAddressSnapshot(order.addressSnapshot);

  return {
    found: true as const,
    orderNumber: order.orderNumber,
    status: order.status,
    total: formatPrice(order.total),
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    carrier: order.carrier || "Shopizo Express",
    trackingNumber: order.trackingNumber || "Pending generation",
    estimatedDelivery: order.estimatedDelivery ? formatDate(order.estimatedDelivery) : "2-4 Business Days",
    deliveryCity: parsedAddress.city || "Destination City",
    itemCount: order.items.reduce((acc, it) => acc + it.quantity, 0),
    items: order.items.map((it) => ({
      name: it.productName,
      quantity: it.quantity,
      price: formatPrice(it.price),
      imageUrl: it.imageUrl,
    })),
    timeline: order.shipmentEvents.map((evt) => ({
      status: evt.status,
      location: evt.location,
      description: evt.description,
      time: formatDate(evt.timestamp),
    })),
    isDemoCarrier: true,
  };
}

export async function toolCheckOrderEligibility(
  params: { orderNumber: string },
  context: ToolContext
) {
  const { orderNumber } = params;
  const cleanOrderNum = orderNumber.trim().toUpperCase();

  const order = await prisma.order.findUnique({
    where: { orderNumber: cleanOrderNum },
    include: { user: { select: { id: true, email: true } } },
  });

  if (!context.userId) {
    return { eligible: false as const, requiresAuth: true, message: "Please sign in to manage this order." };
  }

  if (!order || order.userId !== context.userId) {
    // Same message for "missing" and "not yours" so order numbers can't be probed.
    return { eligible: false as const, message: `Order #${cleanOrderNum} was not found on your account.` };
  }

  const isCancellable = CANCELLABLE_STATUSES.includes(order.status);

  const deliveredAt = await getDeliveredAt(order.id, order.updatedAt);
  const isReturnEligible = order.status === "DELIVERED" && isWithinReturnWindow(deliveredAt);

  return {
    eligible: true as const,
    orderNumber: order.orderNumber,
    currentStatus: order.status,
    cancellable: isCancellable,
    cancellationRule: isCancellable
      ? "This order can be cancelled right now because it has not dispatched."
      : `Cannot cancel: Order is currently ${order.status}. (Only PENDING, CONFIRMED, or PROCESSING orders can be cancelled).`,
    returnable: isReturnEligible,
    returnRule: isReturnEligible
      ? "This order was delivered within the last 7 days and qualifies for a 7-day hassle-free return or replacement."
      : order.status === "DELIVERED"
      ? "7-day return window has elapsed."
      : "Returns are only available once the item has been delivered.",
  };
}

export async function toolExecuteOrderAction(
  params: {
    orderNumber: string;
    actionType: "CANCEL" | "RETURN";
    reason: string;
  },
  context: ToolContext
) {
  const { orderNumber, actionType, reason } = params;
  const cleanOrderNum = orderNumber.trim().toUpperCase();

  const order = await prisma.order.findUnique({
    where: { orderNumber: cleanOrderNum },
    include: { user: { select: { id: true } } },
  });

  if (!context.userId) {
    return { success: false, message: "Please sign in to cancel or return an order." };
  }

  if (!order || order.userId !== context.userId) {
    return { success: false, message: `Order #${cleanOrderNum} was not found on your account.` };
  }

  if (actionType === "CANCEL") {
    const cancelled = CANCELLABLE_STATUSES.includes(order.status)
      ? await cancelOrderAndRestock({
          orderId: order.id,
          reason: reason || "Cancelled via Customer Support Assistant",
          location: "Shopizo Customer System",
        })
      : false;
    if (!cancelled) {
      return {
        success: false,
        message: `Order #${order.orderNumber} cannot be cancelled because its status is already ${order.status}.`,
      };
    }

    return {
      success: true,
      action: "CANCELLATION",
      orderNumber: order.orderNumber,
      newStatus: "CANCELLED",
      refundNote:
        order.paymentMethod === "CARD_TEST" || order.paymentStatus === "PAID"
          ? `100% refund of ${formatPrice(order.total)} initiated to original payment method (3-5 business days).`
          : "No payment was captured (Cash On Delivery order cancelled).",
      message: `Order #${order.orderNumber} has been successfully cancelled in the Shopizo system.`,
    };
  }

  if (actionType === "RETURN") {
    if (order.status !== "DELIVERED") {
      return {
        success: false,
        message: `Only delivered orders can be returned. Current status is ${order.status}.`,
      };
    }

    const createdRequest = await prisma.$transaction([
      prisma.returnRefundRequest.create({
        data: {
          orderId: order.id,
          userId: order.userId,
          reason: reason || "Return requested via Shopizo Assistant",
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
          description: `Return pickup request created. Reason: ${reason || "Not specified"}`,
        },
      }),
    ]);

    return {
      success: true,
      action: "RETURN",
      orderNumber: order.orderNumber,
      returnRequestId: createdRequest[0].id,
      newStatus: "RETURN_REQUESTED",
      pickupNote: "Our courier executive will schedule reverse pickup within 2 business days. Please keep original packaging and all accessories ready.",
      message: `Return request registered successfully for order #${order.orderNumber}.`,
    };
  }

  return { success: false, message: "Invalid action requested." };
}

export async function toolCreateSupportTicket(
  params: {
    customerName: string;
    customerEmail: string;
    category: string;
    priority?: TicketPriority;
    subject: string;
    message: string;
    orderNumber?: string;
  },
  context: ToolContext
) {
  const { customerName, customerEmail, category, priority = "MEDIUM", subject, message, orderNumber } = params;

  let orderId: string | undefined;
  if (orderNumber) {
    const ord = await prisma.order.findUnique({
      where: { orderNumber: orderNumber.trim().toUpperCase() },
      select: { id: true },
    });
    if (ord) orderId = ord.id;
  }

  const ticket = await withUniqueRetry(() => prisma.supportTicket.create({
    data: {
      ticketNumber: generateTicketNumber(),
      userId: context.userId || null,
      customerName: customerName || context.userName || "Valued Shopper",
      customerEmail: customerEmail || context.userEmail || "shopper@shopizo.com",
      orderId: orderId || null,
      category: category.toUpperCase() || "GENERAL",
      priority: (priority in TicketPriority ? priority : "MEDIUM") as TicketPriority,
      status: "OPEN",
      subject: subject || "Customer Support Escalation",
      messages: {
        create: [
          {
            senderId: context.userId || null,
            senderRole: "CUSTOMER",
            message: message,
          },
        ],
      },
    },
  }));

  return {
    success: true,
    ticketNumber: ticket.ticketNumber,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    createdAt: formatDate(ticket.createdAt),
    message: `Support ticket #${ticket.ticketNumber} created successfully. Our senior support team has been notified and will reply to ${ticket.customerEmail} within 2 hours.`,
  };
}

export function toolGetStorePolicy(params: { topic: string }) {
  const { topic } = params;
  const t = topic.toLowerCase();

  if (t.includes("ship") || t.includes("deliver")) {
    return SHOPIZO_POLICIES.shipping;
  }
  if (t.includes("return") || t.includes("refund")) {
    return SHOPIZO_POLICIES.returnsAndRefunds;
  }
  if (t.includes("cancel")) {
    return SHOPIZO_POLICIES.cancellation;
  }
  if (t.includes("pay") || t.includes("cod") || t.includes("card")) {
    return SHOPIZO_POLICIES.payments;
  }
  if (t.includes("coupon") || t.includes("discount") || t.includes("promo")) {
    return SHOPIZO_POLICIES.activeCoupons;
  }
  if (t.includes("warrant") || t.includes("guarantee")) {
    return SHOPIZO_POLICIES.warranty;
  }
  if (t.includes("contact") || t.includes("human") || t.includes("help") || t.includes("agent")) {
    return SHOPIZO_POLICIES.supportEscalation;
  }

  return SHOPIZO_POLICIES;
}

export async function toolGetLatestOrderNumber(context: ToolContext): Promise<string | null> {
  if (!context.userId) return null;
  const latest = await prisma.order.findFirst({
    where: { userId: context.userId },
    orderBy: { createdAt: "desc" },
    select: { orderNumber: true },
  });
  return latest?.orderNumber ?? null;
}
