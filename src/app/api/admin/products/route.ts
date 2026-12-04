import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const products = await prisma.product.findMany({
      include: {
        category: true,
        variants: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = products.map((p) => {
      let images: string[] = [];
      try {
        images = JSON.parse(p.images);
      } catch {}
      return {
        ...p,
        images,
      };
    });

    return NextResponse.json({ products: formatted });
  } catch {
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
    }

    const body = await req.json();
    const {
      name,
      description,
      price, // in Rupees from admin form
      compareAtPrice,
      categoryId,
      brand,
      stock,
      images,
      tags,
    } = body;

    if (!name || !price || !categoryId || !brand) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const sku = `${brand.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const priceInPaise = Math.round(Number(price) * 100);
    const comparePriceInPaise = compareAtPrice ? Math.round(Number(compareAtPrice) * 100) : null;
    const discountPercent =
      comparePriceInPaise && comparePriceInPaise > priceInPaise
        ? Math.round(((comparePriceInPaise - priceInPaise) / comparePriceInPaise) * 100)
        : null;

    const newProduct = await prisma.product.create({
      data: {
        name,
        slug: `${slug}-${Math.floor(100 + Math.random() * 900)}`,
        description: description || name,
        price: priceInPaise,
        compareAtPrice: comparePriceInPaise,
        discountPercent,
        categoryId,
        brand,
        sku,
        stock: Number(stock) || 50,
        images: JSON.stringify(
          Array.isArray(images) && images.length > 0
            ? images
            : ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80"]
        ),
        specifications: JSON.stringify({ Brand: brand, Standard: "Authentic" }),
        tags: tags || "general",
      },
      include: {
        category: true,
      },
    });

    return NextResponse.json({
      success: true,
      product: newProduct,
      message: "Product created successfully",
    });
  } catch (err) {
    console.error("Create product error:", err);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
    }

    const body = await req.json();
    const { id, name, price, stock, isFeatured, isDeal, isTrending } = body;

    if (!id) {
      return NextResponse.json({ error: "Product ID required" }, { status: 400 });
    }

    const data: Prisma.ProductUpdateInput = {};
    if (name) data.name = name;
    if (price !== undefined) data.price = Math.round(Number(price) * 100);
    if (stock !== undefined) data.stock = Number(stock);
    if (isFeatured !== undefined) data.isFeatured = !!isFeatured;
    if (isDeal !== undefined) data.isDeal = !!isDeal;
    if (isTrending !== undefined) data.isTrending = !!isTrending;

    const updated = await prisma.product.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      success: true,
      product: updated,
      message: "Product updated successfully",
    });
  } catch {
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Product ID required" }, { status: 400 });
    }

    await prisma.product.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch {
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
