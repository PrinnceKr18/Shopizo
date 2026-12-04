import { razorpayConfig, verifyWebhookSignature, type RazorpayPayment } from "@/lib/payments/razorpay";
import { recordPaymentFailure, settlePayment } from "@/lib/payments/service";

export const dynamic = "force-dynamic";

interface WebhookEvent {
  event: string;
  payload?: { payment?: { entity?: RazorpayPayment } };
}

/**
 * Razorpay webhooks (Dashboard → Settings → Webhooks), subscribed to payment.captured,
 * payment.authorized, order.paid and payment.failed. Confirms payments even when the
 * customer closes the browser before the redirect. Razorpay retries on any non-2xx reply,
 * and settlePayment is idempotent, so repeats are harmless.
 */
export async function POST(request: Request) {
  if (!razorpayConfig()?.webhookSecret) {
    return new Response("Webhook secret not configured", { status: 503 });
  }

  // Verify against the raw body: re-serialised JSON would not match the signature.
  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"))) {
    return new Response("Invalid signature", { status: 400 });
  }

  let event: WebhookEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const payment = event.payload?.payment?.entity;
  try {
    switch (event.event) {
      case "payment.captured":
      case "payment.authorized":
      case "order.paid":
        if (payment) {
          const result = await settlePayment(payment);
          if (result.outcome === "rejected") console.error(`Webhook ${event.event} for ${payment.id} rejected: ${result.reason}`);
        }
        break;
      case "payment.failed":
        if (payment) await recordPaymentFailure(payment);
        break;
      default:
        break; // not subscribed to anything else; acknowledge so Razorpay doesn't retry
    }
  } catch (err) {
    console.error(`Webhook ${event.event} failed; Razorpay will retry:`, err);
    return new Response("Processing failed", { status: 500 });
  }

  return new Response("ok", { status: 200 });
}
