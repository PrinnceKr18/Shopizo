import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ user: null });
    }

    const [ordersCount, wishlistCount, addresses] = await Promise.all([
      prisma.order.count({ where: { userId: user.id } }),
      prisma.wishlist.count({ where: { userId: user.id } }),
      prisma.address.findMany({
        where: { userId: user.id },
        orderBy: { isDefault: "desc" },
      }),
    ]);

    return NextResponse.json({
      user: {
        ...user,
        ordersCount,
        wishlistCount,
        addresses,
      },
    });
  } catch (err) {
    console.error("Auth me error:", err);
    return NextResponse.json(
      { error: "Failed to fetch user profile" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, phone } = await req.json();

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: name ? name.trim() : user.name,
        phone: phone ? phone.trim() : user.phone,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        avatarUrl: true,
      },
    });

    return NextResponse.json({
      success: true,
      user: updated,
      message: "Profile updated successfully",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
