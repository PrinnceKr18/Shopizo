import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { textContains } from "@/lib/textSearch";
import type { Prisma } from "@/generated/prisma/client";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const brand = searchParams.get("brand") || "";
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const minRating = searchParams.get("rating");
    const inStock = searchParams.get("inStock");
    const sort = searchParams.get("sort") || "featured";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    // Capped so one request can't ask the database for the whole catalogue
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));

    const where: Prisma.ProductWhereInput = {};

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: textContains(q) },
        { description: textContains(q) },
        { brand: textContains(q) },
        { tags: textContains(q) },
      ];
    }

    if (category) {
      where.category = {
        slug: category.toLowerCase(),
      };
    }

    if (brand) {
      where.brand = brand;
    }

    const toPaise = (rupees: string | null) => {
      const n = parseFloat(rupees ?? "");
      return Number.isFinite(n) ? Math.round(n * 100) : undefined;
    };
    const gte = toPaise(minPrice);
    const lte = toPaise(maxPrice);
    if (gte !== undefined || lte !== undefined) {
      where.price = { gte, lte };
    }

    if (minRating) {
      where.rating = { gte: parseFloat(minRating) };
    }

    if (inStock === "true") {
      where.stock = { gt: 0 };
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
    if (sort === "price-asc") orderBy = { price: "asc" };
    else if (sort === "price-desc") orderBy = { price: "desc" };
    else if (sort === "rating") orderBy = { rating: "desc" };
    else if (sort === "newest") orderBy = { createdAt: "desc" };
    else if (sort === "popular") orderBy = { reviewCount: "desc" };

    const [total, products, allBrands] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          variants: { select: { id: true, name: true, price: true, stock: true } },
        },
      }),
      prisma.product.findMany({
        select: { brand: true },
        distinct: ["brand"],
      }),
    ]);

    const formattedProducts = products.map((p) => {
      let images: string[] = [];
      try {
        images = JSON.parse(p.images);
      } catch {
        images = [];
      }

      let specs: Record<string, string> = {};
      try {
        specs = JSON.parse(p.specifications);
      } catch {
        specs = {};
      }

      return {
        ...p,
        images,
        specifications: specs,
      };
    });

    return NextResponse.json({
      products: formattedProducts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      brands: allBrands.map((b) => b.brand).filter(Boolean),
    });
  } catch (err) {
    console.error("Products API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 }
    );
  }
}
