import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SHOPIZO_POLICIES } from "@/lib/ai/knowledgeBase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({
        items: [],
        subtotal: 0,
        shipping: 0,
        discount: 0,
        total: 0,
        itemCount: 0,
      });
    }

    const cartItems = await prisma.cartItem.findMany({
      where: { userId: user.id },
      include: {
        product: true,
        variant: true,
      },
      orderBy: { createdAt: "desc" },
    });

    let subtotal = 0;
    const items = cartItems.map((ci) => {
      let images: string[] = [];
      try {
        images = JSON.parse(ci.product.images);
      } catch {}

      // Server-side authoritative price
      const unitPrice = ci.variant ? ci.variant.price : ci.product.price;
      const itemSubtotal = unitPrice * ci.quantity;
      subtotal += itemSubtotal;

      const availableStock = ci.variant ? ci.variant.stock : ci.product.stock;

      return {
        id: ci.id,
        productId: ci.productId,
        variantId: ci.variantId,
        productName: ci.product.name,
        variantName: ci.variant?.name || null,
        productSlug: ci.product.slug,
        unitPrice,
        quantity: ci.quantity,
        itemSubtotal,
        imageUrl: images[0] || "",
        availableStock,
        inStock: availableStock >= ci.quantity,
      };
    });

    const shipping =
      subtotal >= SHOPIZO_POLICIES.shipping.freeShippingThreshold || subtotal === 0
        ? 0
        : SHOPIZO_POLICIES.shipping.standardDeliveryFee;

    const total = subtotal + shipping;
    const itemCount = items.reduce((acc, it) => acc + it.quantity, 0);

    return NextResponse.json({
      items,
      subtotal,
      shipping,
      discount: 0,
      total,
      itemCount,
      freeShippingThreshold: SHOPIZO_POLICIES.shipping.freeShippingThreshold,
    });
  } catch (err) {
    console.error("Cart GET error:", err);
    return NextResponse.json({ error: "Failed to fetch cart" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json(
        { error: "Please log in to add items to your cart." },
        { status: 401 }
      );
    }

    const { productId, variantId, quantity = 1 } = await req.json();

    if (!productId) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    }

    // Verify product & stock
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: true },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    let maxStock = product.stock;
    if (variantId) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (!variant) {
        return NextResponse.json({ error: "Selected variant not found" }, { status: 404 });
      }
      maxStock = variant.stock;
    }

    if (maxStock < 1) {
      return NextResponse.json(
        { error: "Item is currently out of stock" },
        { status: 400 }
      );
    }

    const existing = await prisma.cartItem.findFirst({
      where: {
        userId: user.id,
        productId,
        variantId: variantId || null,
      },
    });

    let updatedQuantity = quantity;
    if (existing) {
      updatedQuantity = existing.quantity + quantity;
    }

    if (updatedQuantity > maxStock) {
      return NextResponse.json(
        { error: `Only ${maxStock} items available in stock.` },
        { status: 400 }
      );
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: updatedQuantity },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          userId: user.id,
          productId,
          variantId: variantId || null,
          quantity: Math.max(1, quantity),
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Item added to cart",
    });
  } catch (err) {
    console.error("Cart POST error:", err);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { cartItemId, quantity } = await req.json();

    if (!cartItemId || typeof quantity !== "number") {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    if (quantity <= 0) {
      await prisma.cartItem.deleteMany({
        where: { id: cartItemId, userId: user.id },
      });
      return NextResponse.json({ success: true, message: "Item removed" });
    }

    // Verify stock
    const cartItem = await prisma.cartItem.findFirst({
      where: { id: cartItemId, userId: user.id },
      include: { product: true, variant: true },
    });

    if (!cartItem) {
      return NextResponse.json({ error: "Cart item not found" }, { status: 404 });
    }

    const maxStock = cartItem.variant ? cartItem.variant.stock : cartItem.product.stock;
    if (quantity > maxStock) {
      return NextResponse.json(
        { error: `Only ${maxStock} items in stock.` },
        { status: 400 }
      );
    }

    await prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity },
    });

    return NextResponse.json({ success: true, message: "Quantity updated" });
  } catch {
    return NextResponse.json({ error: "Failed to update quantity" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const cartItemId = searchParams.get("id");

    if (cartItemId) {
      await prisma.cartItem.deleteMany({
        where: { id: cartItemId, userId: user.id },
      });
    } else {
      // Clear entire cart
      await prisma.cartItem.deleteMany({
        where: { userId: user.id },
      });
    }

    return NextResponse.json({ success: true, message: "Cart updated" });
  } catch {
    return NextResponse.json({ error: "Failed to delete cart item" }, { status: 500 });
  }
}
