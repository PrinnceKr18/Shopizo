import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { signToken } from "@/lib/auth";
import type { Role } from "@/generated/prisma/client";

/** Empties every table, children first. */
export async function resetDb() {
  await prisma.$transaction([
    prisma.chatMessage.deleteMany(),
    prisma.chatSession.deleteMany(),
    prisma.supportMessage.deleteMany(),
    prisma.supportTicket.deleteMany(),
    prisma.returnRefundRequest.deleteMany(),
    prisma.shipmentEvent.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.wishlist.deleteMany(),
    prisma.review.deleteMany(),
    prisma.productVariant.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.coupon.deleteMany(),
    prisma.address.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

export async function createUser(email: string, role: Role = "CUSTOMER") {
  return prisma.user.create({
    data: { name: email.split("@")[0], email, passwordHash: "x", role },
  });
}

/** A category, one ₹1,000 product with stock 10, and one variant with stock 5. */
export async function createCatalog() {
  const category = await prisma.category.create({
    data: { name: "Electronics", slug: "electronics" },
  });
  const product = await prisma.product.create({
    data: {
      name: "Test Headphones",
      slug: "test-headphones",
      description: "Wireless noise cancelling headphones",
      price: 100000,
      categoryId: category.id,
      brand: "TestBrand",
      sku: "TST-001",
      stock: 10,
      images: "[]",
      specifications: JSON.stringify({ Battery: "60 hours" }),
      tags: "audio,wireless,headphones",
    },
  });
  const variant = await prisma.productVariant.create({
    data: { productId: product.id, name: "Black", sku: "TST-001-BLK", price: 100000, stock: 5, attributes: "{}" },
  });
  return { category, product, variant };
}

export async function createCoupon(overrides: Partial<Parameters<typeof prisma.coupon.create>[0]["data"]> = {}) {
  return prisma.coupon.create({
    data: {
      code: "SAVE10",
      description: "10% off",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderValue: 50000,
      maxDiscount: 50000,
      ...overrides,
    },
  });
}

export async function createOrder(
  userId: string,
  orderNumber: string,
  status: "CONFIRMED" | "SHIPPED" | "DELIVERED" = "CONFIRMED",
  items: { productId: string; variantId?: string; quantity: number }[] = []
) {
  return prisma.order.create({
    data: {
      orderNumber,
      userId,
      addressSnapshot: JSON.stringify({ city: "Bengaluru" }),
      status,
      subtotal: 100000,
      total: 100000,
      paymentMethod: "COD",
      items: {
        create: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId ?? null,
          productName: "Test Headphones",
          productSku: "TST-001",
          price: 100000,
          quantity: i.quantity,
          subtotal: 100000 * i.quantity,
          imageUrl: "",
        })),
      },
      shipmentEvents:
        status === "DELIVERED"
          ? { create: [{ status: "DELIVERED", location: "Bengaluru", description: "Delivered" }] }
          : undefined,
    },
  });
}

/** A NextRequest as a logged-in user would send it (session cookie set), for calling route handlers directly. */
export function request(
  path: string,
  options: { method?: string; body?: unknown; user?: { id: string; email: string; role: Role } } = {}
) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (options.user) {
    const token = signToken({ userId: options.user.id, email: options.user.email, role: options.user.role });
    headers.set("cookie", `shopizo_token=${token}`);
  }
  return new NextRequest(new URL(path, "http://localhost"), {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

export const address = {
  fullName: "Test User",
  addressLine1: "1 MG Road",
  city: "Bengaluru",
  postalCode: "560001",
  phone: "9999999999",
};
