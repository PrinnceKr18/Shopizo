"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  Truck,
  CheckCircle2,
  MapPin,
  CreditCard,
  RotateCcw,
  ChevronLeft,
  Clock,
} from "lucide-react";
import { formatPrice, formatDate } from "@/lib/utils";
import { toast } from "sonner";
import { useCart } from "@/context/CartContext";
import { payWithRazorpay } from "@/lib/razorpayCheckout";
import type { ApiOrderDetail } from "@/types/api";

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  RAZORPAY: "Paid online (Razorpay)",
  COD: "Cash On Delivery",
  CARD_TEST: "Card (demo order)",
};

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  PAID: "text-emerald-600",
  PENDING: "text-amber-600",
  FAILED: "text-rose-600",
  REFUNDED: "text-sky-600",
};

/** The order, or an error message to show. */
async function fetchOrder(id: string): Promise<{ order: ApiOrderDetail } | { error: string }> {
  try {
    const res = await fetch(`/api/orders/${id}`);
    if (!res.ok) return { error: "Could not find requested order" };
    return { order: (await res.json()).order };
  } catch {
    return { error: "Failed to fetch order" };
  }
}

const STATUS_STEPS = [
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PROCESSING", label: "Processing" },
  { key: "SHIPPED", label: "Shipped" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered" },
];

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const [order, setOrder] = useState<ApiOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);
  const [paying, setPaying] = useState(false);
  const { refreshCart } = useCart();

  const showOrder = (result: Awaited<ReturnType<typeof fetchOrder>>) => {
    if ("order" in result) setOrder(result.order);
    else toast.error(result.error);
    setLoading(false);
  };

  // Reload after a cancel/return so the new status and timeline show
  const loadOrder = async () => {
    setLoading(true);
    showOrder(await fetchOrder(id));
  };

  useEffect(() => {
    let active = true;
    fetchOrder(id).then((result) => {
      if (!active) return;
      if ("order" in result) setOrder(result.order);
      else toast.error(result.error);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  const handleCancelOrder = async () => {
    if (!order) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const data = await res.json();

      if (res.ok) {
        toast.success("Order cancelled successfully");
        setCancelModalOpen(false);
        await loadOrder();
      } else {
        toast.error(data.error || "Cannot cancel order");
      }
    } catch {
      toast.error("Failed to cancel order");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleReturnOrder = async () => {
    if (!order) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: returnReason }),
      });
      const data = await res.json();

      if (res.ok) {
        toast.success("Return request submitted successfully");
        setReturnModalOpen(false);
        await loadOrder();
      } else {
        toast.error(data.error || "Failed to submit return");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handlePayNow = async () => {
    if (!order) return;
    setPaying(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/pay`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not start the payment");
        await loadOrder();
        return;
      }
      const result = await payWithRazorpay(data.payment);
      if (result.status === "paid") {
        toast.success("Payment received. Order confirmed!");
        await refreshCart();
        await loadOrder();
      } else if (result.status === "error") {
        toast.error(result.message);
        await loadOrder();
      }
    } catch {
      toast.error("Network error");
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <div className="p-16 text-center text-sm text-gray-500">Loading order details...</div>;
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-gray-900">Order Not Found</h2>
        <Link href="/orders" className="text-xs font-bold text-indigo-600 underline">
          Return to My Orders
        </Link>
      </div>
    );
  }

  // Determine current active step index
  const stepIndex = STATUS_STEPS.findIndex((s) => s.key === order.status);
  const isCancellable = ["AWAITING_PAYMENT", "PENDING", "CONFIRMED", "PROCESSING"].includes(order.status);
  const awaitingPayment = order.status === "AWAITING_PAYMENT";
  const isReturnable = order.status === "DELIVERED";

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-8">
      {/* Top Breadcrumb & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <Link
            href="/orders"
            className="text-xs font-bold text-gray-500 hover:text-indigo-600 flex items-center gap-1 mb-2"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Orders
          </Link>
          <h1 className="text-2xl font-black text-gray-950 flex items-center gap-2">
            <span>Order #{order.orderNumber}</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase bg-indigo-50 text-indigo-700">
              {awaitingPayment ? "Awaiting payment" : order.status.replace(/_/g, " ")}
            </span>
          </h1>
          <p className="text-xs text-gray-500 mt-1">Placed on {formatDate(order.createdAt)}</p>
        </div>

        {/* Action Buttons: Cancel / Return */}
        <div className="flex items-center gap-2 shrink-0">
          {isCancellable && (
            <button
              onClick={() => setCancelModalOpen(true)}
              className="px-4 py-2 border border-rose-300 text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors"
            >
              Cancel Order
            </button>
          )}

          {isReturnable && (
            <button
              onClick={() => setReturnModalOpen(true)}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Request Return
            </button>
          )}
        </div>
      </div>

      {awaitingPayment && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl border border-amber-200 bg-amber-50">
          <div className="flex items-start gap-3 text-xs text-amber-900">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="font-bold text-sm">Payment pending</p>
              <p className="mt-0.5">
                Your items are held until{" "}
                <strong>
                  {order.paymentDueAt
                    ? new Date(order.paymentDueAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
                    : "soon"}
                </strong>
                . If payment isn&apos;t completed by then, the order is cancelled automatically and nothing is charged.
              </p>
            </div>
          </div>
          <button
            onClick={handlePayNow}
            disabled={paying}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shrink-0 disabled:opacity-50"
          >
            {paying ? "Opening payment..." : `Pay ${formatPrice(order.total)}`}
          </button>
        </div>
      )}

      {/* Visual Tracking Stepper */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
            <Truck className="w-4 h-4 text-indigo-600" />
            <span>Shipment Status & Live Progress</span>
          </div>
          <span className="text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded font-mono">
            Carrier: {order.carrier} • AWB: {order.trackingNumber}
          </span>
        </div>

        {/* Stepper Bar */}
        {order.status !== "CANCELLED" && (
          <div className="pt-4 pb-2">
            <div className="grid grid-cols-5 gap-2 relative">
              {STATUS_STEPS.map((step, idx) => {
                const isPassed = stepIndex >= idx;
                const isCurrent = stepIndex === idx;

                return (
                  <div key={step.key} className="flex flex-col items-center text-center space-y-2">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                        isCurrent
                          ? "bg-indigo-600 text-white ring-4 ring-indigo-100"
                          : isPassed
                          ? "bg-emerald-600 text-white"
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {isPassed ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        isPassed ? "text-gray-900" : "text-gray-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Shipment Events Feed */}
        {order.shipmentEvents && order.shipmentEvents.length > 0 && (
          <div className="border-t border-gray-100 pt-5 space-y-3">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Shipment Tracking Logs
            </h4>
            <div className="space-y-3">
              {order.shipmentEvents.map((evt) => (
                <div key={evt.id} className="flex items-start gap-3 text-xs">
                  <div className="w-2 h-2 rounded-full bg-indigo-600 mt-1.5 shrink-0" />
                  <div>
                    <p className="font-bold text-gray-800">{evt.description}</p>
                    <p className="text-[10px] text-gray-400">
                      {evt.location} • {formatDate(evt.timestamp)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-amber-600 font-medium pt-2">
              Note: Carrier updates are synchronized via Shopizo Express Sandbox Integration.
            </p>
          </div>
        )}
      </div>

      {/* Grid: Purchased Items + Address & Payment Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Items List */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-gray-900 pb-3 border-b border-gray-100">
            Items in this Shipment ({order.items?.length || 0})
          </h3>

          <div className="divide-y divide-gray-50">
            {order.items &&
              order.items.map((it) => (
                <div key={it.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={it.imageUrl} alt="" className="w-12 h-12 object-cover rounded-xl border border-gray-100 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 truncate">{it.productName}</p>
                      <p className="text-[10px] text-gray-400">SKU: {it.productSku} • Qty: {it.quantity}</p>
                    </div>
                  </div>
                  <span className="font-bold text-gray-950 shrink-0">{formatPrice(it.subtotal)}</span>
                </div>
              ))}
          </div>

          {/* Pricing calculations */}
          <div className="border-t border-gray-100 pt-3 space-y-1.5 text-xs text-gray-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatPrice(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Discount</span>
                <span>-{formatPrice(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span>{order.shippingFee === 0 ? "FREE" : formatPrice(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between border-t border-gray-100 pt-2 text-sm font-black text-gray-950">
              <span>Grand Total</span>
              <span className="text-indigo-700">{formatPrice(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Address & Payment Snapshot */}
        <div className="lg:col-span-4 space-y-6">
          {/* Address */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-3 text-xs">
            <div className="flex items-center gap-2 text-indigo-600 font-bold">
              <MapPin className="w-4 h-4" />
              <span>Delivery Address</span>
            </div>
            {order.address && (
              <div className="space-y-1 text-gray-600 leading-relaxed">
                <p className="font-bold text-gray-900">{order.address.fullName}</p>
                <p>{order.address.addressLine1}</p>
                {order.address.addressLine2 && <p>{order.address.addressLine2}</p>}
                <p>{order.address.city}, {order.address.state} - {order.address.postalCode}</p>
                <p className="text-gray-500 font-mono text-[11px] pt-1">Phone: {order.address.phone}</p>
              </div>
            )}
          </div>

          {/* Payment */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-3 text-xs">
            <div className="flex items-center gap-2 text-indigo-600 font-bold">
              <CreditCard className="w-4 h-4" />
              <span>Payment Details</span>
            </div>
            <div className="space-y-1 text-gray-600">
              <p>
                Method:{" "}
                <strong>
                  {order.paymentMethod === "RAZORPAY" && order.paymentStatus !== "PAID" && order.paymentStatus !== "REFUNDED"
                    ? "Online (Razorpay)"
                    : PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod}
                </strong>
              </p>
              <p>
                Status:{" "}
                <strong className={PAYMENT_STATUS_STYLES[order.paymentStatus] ?? "text-gray-700"}>
                  {order.paymentMethod === "RAZORPAY" && order.status === "CANCELLED" && order.paymentStatus === "PAID"
                    ? "REFUND IN PROGRESS"
                    : order.paymentStatus}
                </strong>
              </p>
              {order.payments && order.payments.length > 0 && (
                <p className="text-[10px] text-gray-400 font-mono">
                  {order.payments[0].gatewayPaymentId
                    ? `Payment ID: ${order.payments[0].gatewayPaymentId}`
                    : `Txn ID: ${order.payments[0].transactionId}`}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cancel Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-gray-900">Cancel Order #{order.orderNumber}?</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Are you sure you want to cancel this order? Once cancelled, 100% refund will be initiated to your payment method.
            </p>
            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">Reason for cancellation</label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-gray-50"
              >
                <option value="">Select a reason</option>
                <option value="Changed mind">Changed mind</option>
                <option value="Found lower price elsewhere">Found lower price elsewhere</option>
                <option value="Ordered by mistake">Ordered by mistake</option>
                <option value="Delayed delivery timeline">Delayed delivery timeline</option>
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setCancelModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Keep Order
              </button>
              <button
                onClick={handleCancelOrder}
                disabled={submittingAction}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50"
              >
                {submittingAction ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {returnModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-gray-900">Request Return for #{order.orderNumber}</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Items must be unused in original retail packaging. Our courier partner will pick up the parcel within 2 business days.
            </p>
            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">Reason for return</label>
              <select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-gray-50"
              >
                <option value="">Select a reason</option>
                <option value="Defective / Not working properly">Defective / Not working properly</option>
                <option value="Item does not match description">Item does not match description</option>
                <option value="Size / Fit issue">Size / Fit issue</option>
                <option value="Received incorrect product">Received incorrect product</option>
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setReturnModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Dismiss
              </button>
              <button
                onClick={handleReturnOrder}
                disabled={submittingAction || !returnReason}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl disabled:opacity-50"
              >
                {submittingAction ? "Submitting..." : "Submit Return Request"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
