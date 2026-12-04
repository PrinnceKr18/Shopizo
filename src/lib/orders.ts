import { OrderStatus } from "@/generated/prisma/client";
import { withTransactionRetry } from "./ids";
import { prisma } from "./prisma";

export const CANCELLABLE_STATUSES: OrderStatus[] = ["PENDING", "CONFIRMED", "PROCESSING"];

type StockLine = { productId: string; variantId: string | null; quantity: number };

/**
 * Every transaction that changes stock locks rows in the same order: variants by id, then
 * products by id. Two transactions locking the same rows in opposite orders would
 * deadlock in Postgres; a fixed order prevents that.
 */
export function stockLockOrder<T extends StockLine>(lines: T[]) {
  const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const variants = lines
    .filter((l): l is T & { variantId: string } => !!l.variantId)
    .sort((a, b) => byId(a.variantId, b.variantId));
  const products = [...lines].sort((a, b) => byId(a.productId, b.productId));
  return { variants, products };
}

/**
 * Cancels an order atomically and returns its items to stock.
 * The status change is conditional, so two simultaneous cancel requests
 * can't both succeed (and restock twice). Returns false if the order
 * was no longer cancellable.
 */
export async function cancelOrderAndRestock(params: {
  orderId: string;
  reason: string;
  location: string;
}): Promise<boolean> {
  const { orderId, reason, location } = params;

  return withTransactionRetry(() => prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { paymentStatus: true, items: { select: { productId: true, variantId: true, quantity: true } } },
    });
    if (!order) return false;

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: { in: CANCELLABLE_STATUSES } },
      data: {
        status: "CANCELLED",
        cancellationReason: reason,
        paymentStatus: order.paymentStatus === "PAID" ? "REFUNDED" : "PENDING",
      },
    });
    if (updated.count === 0) return false;

    const { variants, products } = stockLockOrder(order.items);
    for (const item of variants) {
      await tx.productVariant.updateMany({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
    }
    for (const item of products) {
      await tx.product.updateMany({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    await tx.shipmentEvent.create({
      data: {
        orderId,
        status: "CANCELLED",
        location,
        description: `Order cancelled by customer. Reason: ${reason}`,
      },
    });

    return true;
  }));
}

/** The delivery address copied onto the order at checkout (Order.addressSnapshot). */
export interface AddressSnapshot {
  fullName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
}

export function parseAddressSnapshot(json: string): AddressSnapshot {
  try {
    const value: unknown = JSON.parse(json);
    return value && typeof value === "object" ? (value as AddressSnapshot) : {};
  } catch {
    return {};
  }
}

export const RETURN_WINDOW_DAYS = 7;

/** When the order was delivered: the latest DELIVERED shipment event, else the order's last update. */
export async function getDeliveredAt(orderId: string, fallback: Date): Promise<Date> {
  const event = await prisma.shipmentEvent.findFirst({
    where: { orderId, status: "DELIVERED" },
    orderBy: { timestamp: "desc" },
    select: { timestamp: true },
  });
  return event?.timestamp ?? fallback;
}

export function isWithinReturnWindow(deliveredAt: Date): boolean {
  return Date.now() - deliveredAt.getTime() <= RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}
