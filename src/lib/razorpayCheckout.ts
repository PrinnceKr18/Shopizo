// Browser side of Razorpay Checkout (https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/).
import type { CheckoutOptions } from "@/lib/payments/service";

interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", handler: (response: unknown) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
let scriptLoading: Promise<void> | null = null;

/** Loads checkout.js once, on first use, so pages that never take payment don't load it. */
function loadCheckoutScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  scriptLoading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoading = null; // allow a retry
      script.remove();
      reject(new Error("Could not load Razorpay. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
  return scriptLoading;
}

export type PayResult =
  | { status: "paid"; orderId: string; orderNumber: string }
  /** The customer closed the payment window without paying. */
  | { status: "dismissed" }
  | { status: "error"; message: string };

/**
 * Opens Razorpay Checkout for an order and resolves once the server has confirmed the
 * payment (or the customer gave up). Failed attempts are handled inside the Razorpay
 * window, which lets the customer try another method.
 */
export async function payWithRazorpay(options: CheckoutOptions): Promise<PayResult> {
  try {
    await loadCheckoutScript();
  } catch (err) {
    return { status: "error", message: (err as Error).message };
  }

  return new Promise<PayResult>((resolve) => {
    const rzp = new window.Razorpay!({
      key: options.key,
      amount: options.amount,
      currency: options.currency,
      name: options.name,
      description: options.description,
      order_id: options.order_id,
      timeout: options.timeout,
      prefill: options.prefill,
      notes: options.notes,
      theme: { color: "#4f46e5" },
      modal: { ondismiss: () => resolve({ status: "dismissed" }) },
      handler: async (response: RazorpaySuccess) => {
        try {
          const res = await fetch("/api/payments/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const data = await res.json();
          if (res.ok && data.status === "paid") {
            resolve({ status: "paid", orderId: data.orderId, orderNumber: data.orderNumber });
          } else {
            resolve({ status: "error", message: data.error || "Payment could not be confirmed." });
          }
        } catch {
          resolve({
            status: "error",
            message: "We couldn't confirm your payment yet. If you were charged, your order will update shortly.",
          });
        }
      },
    });
    rzp.on("payment.failed", () => {
      // Razorpay shows the reason and lets the customer retry in the same window.
    });
    rzp.open();
  });
}
