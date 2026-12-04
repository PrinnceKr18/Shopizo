import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, RULES } from "@/lib/rateLimit";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SHOPIZO_POLICIES } from "@/lib/ai/knowledgeBase";
import {
  generateOrderNumber,
  generateTrackingNumber,
  generateTransactionId,
  withTransactionRetry,
} from "@/lib/ids";
import { stockLockOrder } from "@/lib/orders";

// Thrown inside the checkout transaction for problems the customer can fix (sold out, bad coupon).
// Throwing rolls back everything, including stock and coupon usage.
class CheckoutError extends Error {}

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orders = await prisma.order.findMany({
      where: { userId: user.id },
      include: {
        items: true,
        shipmentEvents: { orderBy: { timestamp: "desc" } },
        returnRequests: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("Orders GET error:", err);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json(
        { error: "You must be signed in to complete checkout." },
        { status: 401 }
      );
    }

    const limited = checkRateLimit(RULES.checkout, user.id);
    if (limited) return limited;

    const body = await req.json();
    const {
      address,
      paymentMethod = "CARD_TEST",
      couponCode,
      notes,
      cardTestDetails,
    } = body;

    if (!address || !address.fullName || !address.addressLine1 || !address.city || !address.postalCode || !address.phone) {
      return NextResponse.json(
        { error: "Complete delivery address is required" },
        { status: 400 }
      );
    }

    // Fetch user's cart items
    const cartItems = await prisma.cartItem.findMany({
      where: { userId: user.id },
      include: { product: true, variant: true },
    });

    if (cartItems.length === 0) {
      return NextResponse.json(
        { error: "Your shopping cart is empty" },
        { status: 400 }
      );
    }

    // Server-side validation of stock & authoritative prices
    let calculatedSubtotal = 0;
    const validatedItems: {
      productId: string;
      variantId: string | null;
      productName: string;
      productSku: string;
      price: number;
      quantity: number;
      subtotal: number;
      imageUrl: string;
    }[] = [];

    for (const item of cartItems) {
      const availableStock = item.variant ? item.variant.stock : item.product.stock;
      if (availableStock < item.quantity) {
        return NextResponse.json(
          {
            error: `Insufficient stock for "${item.product.name}". Only ${availableStock} available.`,
          },
          { status: 400 }
        );
      }

      const unitPrice = item.variant ? item.variant.price : item.product.price;
      const itemSubtotal = unitPrice * item.quantity;
      calculatedSubtotal += itemSubtotal;

      let images: string[] = [];
      try {
        images = JSON.parse(item.product.images);
      } catch {}

      validatedItems.push({
        productId: item.productId,
        variantId: item.variantId || null,
        productName: item.product.name,
        productSku: item.variant ? item.variant.sku : item.product.sku,
        price: unitPrice,
        quantity: item.quantity,
        subtotal: itemSubtotal,
        imageUrl: images[0] || "",
      });
    }

    // Shipping fee calculation
    const shippingFee =
      calculatedSubtotal >= SHOPIZO_POLICIES.shipping.freeShippingThreshold
        ? 0
        : SHOPIZO_POLICIES.shipping.standardDeliveryFee;

    const paymentStatus: "PAID" | "PENDING" = paymentMethod === "CARD_TEST" ? "PAID" : "PENDING";
    // Test mode only: raw card details are never read or stored.
    void cardTestDetails;

    // One atomic transaction: coupon redemption, stock reservation, order creation, cart clear.
    // Every check that guards money or stock happens inside it, with conditional updates,
    // so concurrent checkouts cannot oversell stock or exceed a coupon's usage limit.
    const order = await withTransactionRetry(() =>
      prisma.$transaction(async (tx) => {
        // 1. Coupon: validate and redeem atomically
        let discountAmount = 0;
        let validCouponId: string | null = null;

        if (couponCode) {
          const code = String(couponCode).trim().toUpperCase();
          const coupon = await tx.coupon.findUnique({ where: { code } });

          if (!coupon || !coupon.isActive) {
            throw new CheckoutError(`Coupon "${code}" is invalid or no longer active. Remove it and try again.`);
          }
          if (coupon.expiresAt && coupon.expiresAt < new Date()) {
            throw new CheckoutError(`Coupon "${code}" has expired. Remove it and try again.`);
          }
          if (calculatedSubtotal < coupon.minOrderValue) {
            throw new CheckoutError(
              `Coupon "${code}" needs a minimum order of ₹${(coupon.minOrderValue / 100).toLocaleString("en-IN")}.`
            );
          }

          // Conditional increment: only succeeds while usedCount < usageLimit
          const redeemed = await tx.coupon.updateMany({
            where: { id: coupon.id, usedCount: { lt: coupon.usageLimit } },
            data: { usedCount: { increment: 1 } },
          });
          if (redeemed.count === 0) {
            throw new CheckoutError(`Coupon "${code}" has reached its usage limit. Remove it and try again.`);
          }

          validCouponId = coupon.id;
          if (coupon.discountType === "PERCENT") {
            discountAmount = Math.round((calculatedSubtotal * coupon.discountValue) / 100);
            if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
              discountAmount = coupon.maxDiscount;
            }
          } else {
            discountAmount = coupon.discountValue;
          }
          discountAmount = Math.min(discountAmount, calculatedSubtotal);
        }

        // 2. Reserve stock: decrement only if enough is still available.
        //    Rows are locked in a fixed order (see stockLockOrder) so concurrent checkouts can't deadlock.
        const { variants, products } = stockLockOrder(cartItems);
        for (const item of variants) {
          const v = await tx.productVariant.updateMany({
            where: { id: item.variantId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (v.count === 0) {
            throw new CheckoutError(`"${item.product.name}" just sold out in your selected option. Please update your cart.`);
          }
        }
        for (const item of products) {
          const p = await tx.product.updateMany({
            where: { id: item.productId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (p.count === 0) {
            throw new CheckoutError(`"${item.product.name}" just sold out. Please update your cart.`);
          }
        }

        const finalTotal = Math.max(0, calculatedSubtotal + shippingFee - discountAmount);

        // 3. Create the order
        const newOrder = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId: user.id,
            addressSnapshot: JSON.stringify(address),
            status: "CONFIRMED",
            subtotal: calculatedSubtotal,
            discount: discountAmount,
            shippingFee,
            tax: 0,
            total: finalTotal,
            paymentMethod,
            paymentStatus,
            couponId: validCouponId,
            notes: notes || null,
            trackingNumber: generateTrackingNumber(),
            carrier: "Shopizo Express",
            estimatedDelivery: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            items: {
              create: validatedItems,
            },
            payments: {
              create: [
                {
                  amount: finalTotal,
                  currency: "INR",
                  method: paymentMethod,
                  status: paymentStatus,
                  transactionId: generateTransactionId(),
                  paymentGatewayData: JSON.stringify({
                    gateway: "Shopizo Sandbox Gateway",
                    paymentMode: paymentMethod,
                    verifiedAt: new Date().toISOString(),
                  }),
                },
              ],
            },
            shipmentEvents: {
              create: [
                {
                  status: "CONFIRMED",
                  location: "Shopizo Central Hub, Bengaluru",
                  description: "Payment confirmed. Order received and verified for packing.",
                },
              ],
            },
          },
          include: {
            items: true,
          },
        });

        // 4. Clear customer's cart
        await tx.cartItem.deleteMany({
          where: { userId: user.id },
        });

        return newOrder;
      })
    );

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      total: order.total,
      trackingNumber: order.trackingNumber,
      message: "Order placed successfully!",
    });
  } catch (err) {
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("Order creation error:", err);
    return NextResponse.json(
      { error: "Failed to place order. Please review your details and try again." },
      { status: 500 }
    );
  }
}
