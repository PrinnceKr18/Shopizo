import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { sweepPayments } from "@/lib/payments/service";

export const dynamic = "force-dynamic";

/**
 * Expires unpaid orders and retries failed refunds. Checkout already runs this, but a
 * scheduler should call it every few minutes so stock is released on quiet days too:
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/payments
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });

  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await sweepPayments({ limit: 100 });
  return NextResponse.json(summary);
}
