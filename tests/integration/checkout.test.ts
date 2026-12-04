import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { POST as placeOrder } from "@/app/api/orders/route";
import { POST as cancelOrder } from "@/app/api/orders/[id]/cancel/route";
import { address, createCatalog, createCoupon, createUser, request, resetDb } from "../helpers/fixtures";
import type { Role } from "@/generated/prisma/client";

type TestUser = { id: string; email: string; role: Role };

async function addToCart(userId: string, productId: string, variantId: string, quantity: number) {
  await prisma.cartItem.create({ data: { userId, productId, variantId, quantity } });
}

async function checkout(user: TestUser, couponCode?: string) {
  const res = await placeOrder(
    request("/api/orders", { method: "POST", user, body: { address, paymentMethod: "COD", couponCode } })
  );
  return { status: res.status, data: await res.json() };
}

const stockOf = async (productId: string, variantId: string) => ({
  product: (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).stock,
  variant: (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock,
});

describe("checkout", () => {
  beforeEach(resetDb);

  it("places an order, reserves stock, redeems the coupon and clears the cart", async () => {
    const user = await createUser("a@test.com");
    const { product, variant } = await createCatalog();
    const coupon = await createCoupon();
    await addToCart(user.id, product.id, variant.id, 2);

    const { status, data } = await checkout(user, "save10");

    expect(status).toBe(200);
    expect(data.orderNumber).toMatch(/^SHP-\d{4}-\d{8}$/);
    // ₹2,000 subtotal, free shipping over ₹999, 10% off = ₹1,800
    expect(data.total).toBe(180000);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 8, variant: 3 });
    expect((await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } })).usedCount).toBe(1);
    expect(await prisma.cartItem.count({ where: { userId: user.id } })).toBe(0);
  });

  it("refuses a coupon at its usage limit and rolls everything back", async () => {
    const user = await createUser("a@test.com");
    const { product, variant } = await createCatalog();
    await createCoupon({ usageLimit: 3, usedCount: 3 });
    await addToCart(user.id, product.id, variant.id, 2);

    const { status, data } = await checkout(user, "SAVE10");

    expect(status).toBe(409);
    expect(data.error).toMatch(/usage limit/);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 10, variant: 5 });
    expect(await prisma.cartItem.count({ where: { userId: user.id } })).toBe(1);
    expect(await prisma.order.count()).toBe(0);
  });

  it("refuses an expired coupon", async () => {
    const user = await createUser("a@test.com");
    const { product, variant } = await createCatalog();
    await createCoupon({ expiresAt: new Date(Date.now() - 1000) });
    await addToCart(user.id, product.id, variant.id, 1);

    const { status, data } = await checkout(user, "SAVE10");

    expect(status).toBe(409);
    expect(data.error).toMatch(/expired/);
  });

  it("refuses a cart that asks for more than is in stock, with the same 409 as a lost race", async () => {
    const user = await createUser("a@test.com");
    const { product, variant } = await createCatalog();
    await addToCart(user.id, product.id, variant.id, 6); // variant stock is 5

    const { status, data } = await checkout(user);

    expect(status).toBe(409);
    expect(data.error).toMatch(/Only 5 available/);
    expect(await prisma.order.count()).toBe(0);
  });

  it("sells the last unit to exactly one of two simultaneous buyers", async () => {
    const a = await createUser("a@test.com");
    const b = await createUser("b@test.com");
    const { product, variant } = await createCatalog();
    await prisma.productVariant.update({ where: { id: variant.id }, data: { stock: 1 } });
    await prisma.product.update({ where: { id: product.id }, data: { stock: 1 } });
    await addToCart(a.id, product.id, variant.id, 1);
    await addToCart(b.id, product.id, variant.id, 1);

    const results = await Promise.all([checkout(a), checkout(b)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 0, variant: 0 });
    expect(await prisma.order.count()).toBe(1);
  });

  it("completes concurrent checkouts whose carts list the same items in opposite orders", async () => {
    // Without a fixed lock order, Postgres would deadlock: A locks item 1 then waits for 2,
    // while B locks item 2 then waits for 1.
    const { product, variant, category } = await createCatalog();
    const product2 = await prisma.product.create({
      data: {
        name: "Test Speaker", slug: "test-speaker", description: "Speaker", price: 50000,
        categoryId: category.id, brand: "TestBrand", sku: "TST-002", stock: 50,
        images: "[]", specifications: "{}", tags: "audio",
      },
    });
    const variant2 = await prisma.productVariant.create({
      data: { productId: product2.id, name: "Red", sku: "TST-002-RED", price: 50000, stock: 50, attributes: "{}" },
    });
    await prisma.product.update({ where: { id: product.id }, data: { stock: 50 } });
    await prisma.productVariant.update({ where: { id: variant.id }, data: { stock: 50 } });

    const buyers: TestUser[] = [];
    for (let i = 0; i < 8; i++) {
      const user = await createUser(`buyer${i}@test.com`);
      const lines: [string, string][] = [[product.id, variant.id], [product2.id, variant2.id]];
      if (i % 2) lines.reverse();
      for (const [productId, variantId] of lines) await addToCart(user.id, productId, variantId, 1);
      buyers.push(user);
    }

    const results = await Promise.all(buyers.map((u) => checkout(u)));

    expect(results.map((r) => r.status)).toEqual(Array(8).fill(200));
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 42, variant: 42 });
    expect(await stockOf(product2.id, variant2.id)).toEqual({ product: 42, variant: 42 });
  });

  it("requires sign-in", async () => {
    const res = await placeOrder(request("/api/orders", { method: "POST", body: { address } }));
    expect(res.status).toBe(401);
  });
});

describe("cancellation", () => {
  beforeEach(resetDb);

  async function placedOrder() {
    const user = await createUser("a@test.com");
    const { product, variant } = await createCatalog();
    await addToCart(user.id, product.id, variant.id, 2);
    const { data } = await checkout(user);
    return { user, product, variant, orderNumber: data.orderNumber as string };
  }

  const cancel = (orderNumber: string, user: TestUser) =>
    cancelOrder(request(`/api/orders/${orderNumber}/cancel`, { method: "POST", user, body: { reason: "test" } }), {
      params: Promise.resolve({ id: orderNumber }),
    });

  it("cancels and returns the items to stock", async () => {
    const { user, product, variant, orderNumber } = await placedOrder();

    const res = await cancel(orderNumber, user);

    expect(res.status).toBe(200);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 10, variant: 5 });
    expect((await prisma.order.findUniqueOrThrow({ where: { orderNumber } })).status).toBe("CANCELLED");
  });

  it("refuses a second cancel without restocking twice", async () => {
    const { user, product, variant, orderNumber } = await placedOrder();
    await cancel(orderNumber, user);

    const res = await cancel(orderNumber, user);

    expect(res.status).toBe(400);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 10, variant: 5 });
  });

  it("handles two simultaneous cancels of the same order", async () => {
    const { user, product, variant, orderNumber } = await placedOrder();

    const results = await Promise.all([cancel(orderNumber, user), cancel(orderNumber, user)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(await stockOf(product.id, variant.id)).toEqual({ product: 10, variant: 5 });
  });

  it("forbids cancelling another customer's order", async () => {
    const { orderNumber } = await placedOrder();
    const intruder = await createUser("intruder@test.com");

    const res = await cancel(orderNumber, intruder);

    expect(res.status).toBe(403);
    expect((await prisma.order.findUniqueOrThrow({ where: { orderNumber } })).status).toBe("CONFIRMED");
  });
});
