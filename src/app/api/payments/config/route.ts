import { NextResponse } from "next/server";
import { razorpayEnabled } from "@/lib/payments/razorpay";

export const dynamic = "force-dynamic";

/** Which payment methods checkout should offer. */
export async function GET() {
  return NextResponse.json({ razorpay: razorpayEnabled(), cod: true });
}
