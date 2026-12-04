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
import { cancelOrderAndRestock, stockLockOrder } from "@/lib/orders";
import { razorpayEnabled } from "@/lib/payments/razorpay";
import {
  MIN_ONLINE_AMOUNT,
  PAYMENT_WINDOW_MS,
  startOnlinePayment,
  sweepPaymentsQuietly,
} from "@/lib/payments/service";

const PAYMENT_METHODS = ["RAZORPAY", "COD"] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];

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
    const { address, couponCode, notes } = body;
    const paymentMethod: PaymentMethod = body.paymentMethod ?? "RAZORPAY";

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return NextResponse.json({ error: "Choose online payment or Cash on Delivery." }, { status: 400 });
    }
    if (paymentMethod === "RAZORPAY" && !razorpayEnabled()) {
      return NextResponse.json(
        { error: "Online payment is not available right now. Please choose Cash on Delivery." },
        { status: 400 }
      );
    }

    if (!address || !address.fullName || !address.addressLine1 || !address.city || !address.postalCode || !address.phone) {
      return NextResponse.json(
        { error: "Complete delivery address is required" },
        { status: 400 }
      );
    }

    // Release stock held by unpaid orders whose payment window has closed.
    await sweepPaymentsQuietly();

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
          // 409 like the sold-out check inside the transaction: which of the two catches a
          // race depends on timing, and clients should get the same answer either way.
          { status: 409 }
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

    const online = paymentMethod === "RAZORPAY";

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
        if (online && finalTotal < MIN_ONLINE_AMOUNT) {
          throw new CheckoutError("This order total is too small to pay online. Please choose Cash on Delivery.");
        }

        // 3. Create the order
        const newOrder = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId: user.id,
            addressSnapshot: JSON.stringify(address),
            // Online orders hold stock until paid; COD orders are confirmed straight away.
            status: online ? "AWAITING_PAYMENT" : "CONFIRMED",
            paymentDueAt: online ? new Date(Date.now() + PAYMENT_WINDOW_MS) : null,
            subtotal: calculatedSubtotal,
            discount: discountAmount,
            shippingFee,
            tax: 0,
            total: finalTotal,
            paymentMethod,
            paymentStatus: "PENDING",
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
                  status: "PENDING",
                  transactionId: generateTransactionId(),
                  paymentGatewayData: JSON.stringify({ gateway: online ? "razorpay" : "cod" }),
                },
              ],
            },
            // Online orders get their "confirmed" event when the payment is settled.
            shipmentEvents: online
              ? undefined
              : {
                  create: [
                    {
                      status: "CONFIRMED",
                      location: "Shopizo Central Hub, Bengaluru",
                      description: "Order received and verified for packing. Pay on delivery.",
                    },
                  ],
                },
          },
          include: {
            items: true,
          },
        });

        // 4. COD: clear the cart now. Online: the cart is kept until the payment succeeds,
        //    so an abandoned payment doesn't lose it.
        if (!online) {
          await tx.cartItem.deleteMany({ where: { userId: user.id } });
        }

        return newOrder;
      })
    );

    if (online) {
      try {
        const payment = await startOnlinePayment(order.id);
        return NextResponse.json({
          success: true,
          orderId: order.id,
          orderNumber: order.orderNumber,
          total: order.total,
          status: "AWAITING_PAYMENT",
          payment,
        });
      } catch (err) {
        console.error(`Could not start payment for order ${order.orderNumber}:`, err);
        await cancelOrderAndRestock({
          orderId: order.id,
          reason: "Payment could not be started",
          location: "Shopizo Payments",
          description: "Order cancelled because the payment could not be started. Items returned to stock.",
          fromStatuses: ["AWAITING_PAYMENT"],
        });
        return NextResponse.json(
          { error: "We couldn't start the payment. Nothing was charged. Please try again or choose Cash on Delivery." },
          { status: 502 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      total: order.total,
      status: order.status,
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
