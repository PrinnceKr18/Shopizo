import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        variants: true,
        reviews: {
          include: {
            user: { select: { id: true, name: true, avatarUrl: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Related products in the same category
    const relatedProducts = await prisma.product.findMany({
      where: {
        categoryId: product.categoryId,
        id: { not: product.id },
      },
      take: 4,
      include: {
        category: { select: { name: true, slug: true } },
      },
    });

    let images: string[] = [];
    try {
      images = JSON.parse(product.images);
    } catch {
      images = [];
    }

    let specifications: Record<string, string> = {};
    try {
      specifications = JSON.parse(product.specifications);
    } catch {
      specifications = {};
    }

    const formattedRelated = relatedProducts.map((p) => {
      let rImgs: string[] = [];
      try {
        rImgs = JSON.parse(p.images);
      } catch {}
      return {
        ...p,
        images: rImgs,
      };
    });

    return NextResponse.json({
      product: {
        ...product,
        images,
        specifications,
      },
      related: formattedRelated,
    });
  } catch (err) {
    console.error("Product detail API error:", err);
    return NextResponse.json(
      { error: "Failed to load product details" },
      { status: 500 }
    );
  }
}
