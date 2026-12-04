import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientIp, RULES } from "@/lib/rateLimit";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal } = await req.json();

    const limited = checkRateLimit(RULES.couponValidate, clientIp(req));
    if (limited) return limited;

    if (!code || typeof subtotal !== "number") {
      return NextResponse.json(
        { error: "Coupon code and cart subtotal are required" },
        { status: 400 }
      );
    }

    const cleanCode = code.trim().toUpperCase();

    const coupon = await prisma.coupon.findUnique({
      where: { code: cleanCode },
    });

    if (!coupon || !coupon.isActive) {
      return NextResponse.json(
        { error: `Coupon code "${cleanCode}" is invalid or expired` },
        { status: 400 }
      );
    }

    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This coupon code has expired" },
        { status: 400 }
      );
    }

    if (coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json(
        { error: "This coupon code has reached its usage limit" },
        { status: 400 }
      );
    }

    if (subtotal < coupon.minOrderValue) {
      const required = (coupon.minOrderValue / 100).toLocaleString("en-IN");
      return NextResponse.json(
        { error: `Minimum order value of ₹${required} required for code ${cleanCode}` },
        { status: 400 }
      );
    }

    let discount = 0;
    if (coupon.discountType === "PERCENT") {
      discount = Math.round((subtotal * coupon.discountValue) / 100);
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }

    // Ensure discount does not exceed subtotal
    discount = Math.min(discount, subtotal);

    return NextResponse.json({
      success: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount: discount,
      },
      message: `Coupon "${cleanCode}" applied successfully!`,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to validate coupon" },
      { status: 500 }
    );
  }
}
