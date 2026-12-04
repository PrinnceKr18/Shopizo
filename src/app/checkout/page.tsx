"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  CreditCard,
  Banknote,
  CheckCircle2,
  Lock,
  ArrowRight,
  MapPin,
  Plus,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/utils";
import { toast } from "sonner";

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { items, subtotal, shipping, discount, total, coupon, clearCart } = useCart();

  // Address form states
  const [selectedAddressId, setSelectedAddressId] = useState<string>("new");
  const [fullName, setFullName] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [state, setState] = useState("Karnataka");
  const [postalCode, setPostalCode] = useState("560038");
  const [phone, setPhone] = useState("");

  // Payment method: "CARD_TEST" | "COD"
  const [paymentMethod, setPaymentMethod] = useState<"CARD_TEST" | "COD">("CARD_TEST");

  // Simulated test card fields
  const [cardName] = useState("Rahul Sharma"); // test-mode card, not editable
  const [cardNumber, setCardNumber] = useState("4242 •••• •••• 4242");
  const [cardExpiry, setCardExpiry] = useState("12/28");
  const [cardCvv, setCardCvv] = useState("888");

  const [notes] = useState(""); // no notes field in the form yet
  const [submitting, setSubmitting] = useState(false);

  const addresses = useMemo(() => user?.addresses ?? [], [user]);

  // Prefill the form from the account once per user and address list (React's "adjust state
  // when a prop changes" pattern), so later edits by the shopper aren't overwritten.
  const prefillKey = user ? `${user.id}:${addresses.map((a) => a.id).join(",")}` : null;
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  if (user && prefillKey !== prefilledFor) {
    setPrefilledFor(prefillKey);
    const def = addresses.find((a) => a.isDefault) || addresses[0];
    if (def) {
      setSelectedAddressId(def.id);
      setFullName(def.fullName);
      setAddressLine1(def.addressLine1);
      setAddressLine2(def.addressLine2 || "");
      setCity(def.city);
      setState(def.state);
      setPostalCode(def.postalCode);
      setPhone(def.phone);
    } else {
      setFullName(user.name || "");
      setPhone(user.phone || "+91 98765 43210");
    }
  }

  // Handle switching saved addresses
  const handleSelectAddress = (id: string) => {
    setSelectedAddressId(id);
    if (id !== "new") {
      const addr = addresses.find((a) => a.id === id);
      if (addr) {
        setFullName(addr.fullName);
        setAddressLine1(addr.addressLine1);
        setAddressLine2(addr.addressLine2 || "");
        setCity(addr.city);
        setState(addr.state);
        setPostalCode(addr.postalCode);
        setPhone(addr.phone);
      }
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.error("Please sign in to place an order");
      router.push("/login?redirect=/checkout");
      return;
    }

    if (!fullName || !addressLine1 || !city || !postalCode || !phone) {
      toast.error("Please complete all required delivery address fields");
      return;
    }

    if (items.length === 0) {
      toast.error("Your cart is empty");
      router.push("/products");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        address: {
          fullName,
          addressLine1,
          addressLine2,
          city,
          state,
          postalCode,
          country: "India",
          phone,
        },
        paymentMethod,
        couponCode: coupon?.code || null,
        notes,
        cardTestDetails:
          paymentMethod === "CARD_TEST"
            ? {
                cardHolder: cardName,
                cardNumber: cardNumber.replace(/\s+/g, ""),
              }
            : null,
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Failed to place order");
        setSubmitting(false);
        return;
      }

      clearCart();
      toast.success("Order confirmed successfully!");
      router.push(`/checkout/confirmation?orderId=${data.orderId}&orderNumber=${data.orderNumber}`);
    } catch {
      toast.error("Network error while submitting order");
      setSubmitting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Sign in to Checkout</h2>
        <p className="text-xs text-gray-500">
          For order tracking, security, and address persistence, an account is required to place orders.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/login?redirect=/checkout"
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold"
          >
            Sign In Now
          </Link>
          <Link
            href="/register?redirect=/checkout"
            className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight">
          Secure Checkout
        </h1>
        <p className="text-xs text-gray-500 mt-1">Complete your delivery address and test-mode payment</p>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Delivery Address & Payment Choice */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Step 1: Delivery Address */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
              <MapPin className="w-4 h-4 text-indigo-600" />
              <span>1. Delivery Address</span>
            </div>

            {/* Saved addresses selector if available */}
            {addresses.length > 0 && (
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Saved Addresses</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      onClick={() => handleSelectAddress(addr.id)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all text-xs ${
                        selectedAddressId === addr.id
                          ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-gray-900">
                        <span>{addr.fullName}</span>
                        {addr.isDefault && (
                          <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.2 rounded">Default</span>
                        )}
                      </div>
                      <p className="text-gray-600 mt-1 line-clamp-2">{addr.addressLine1}, {addr.city}</p>
                      <p className="text-gray-500 text-[11px] mt-0.5">{addr.phone}</p>
                    </div>
                  ))}

                  <div
                    onClick={() => handleSelectAddress("new")}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all text-xs flex items-center justify-center gap-1.5 ${
                      selectedAddressId === "new"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-bold"
                        : "border-dashed border-gray-300 text-gray-500 hover:border-gray-400"
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Enter New Address</span>
                  </div>
                </div>
              </div>
            )}

            {/* Address Input Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2 space-y-1">
                <label className="font-semibold text-gray-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="font-semibold text-gray-700">Street Address Line 1 *</label>
                <input
                  type="text"
                  required
                  placeholder="House number, apartment, street"
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="font-semibold text-gray-700">Landmark / Line 2 (Optional)</label>
                <input
                  type="text"
                  placeholder="Near Metro Station or Landmark"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700">State *</label>
                <input
                  type="text"
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700">Postal PIN Code *</label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-gray-700">Contact Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Payment Method */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
              <CreditCard className="w-4 h-4 text-indigo-600" />
              <span>2. Payment Option (Sandbox Demo Gateway)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Sandbox Card Option */}
              <div
                onClick={() => setPaymentMethod("CARD_TEST")}
                className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                  paymentMethod === "CARD_TEST"
                    ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs text-gray-900">
                    <CreditCard className="w-4 h-4 text-indigo-600" />
                    <span>Credit / Debit Card (Test Mode)</span>
                  </div>
                  {paymentMethod === "CARD_TEST" && (
                    <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-2 leading-relaxed">
                  Instant sandbox simulation. No actual bank charge made.
                </p>
              </div>

              {/* Cash On Delivery Option */}
              <div
                onClick={() => setPaymentMethod("COD")}
                className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                  paymentMethod === "COD"
                    ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-xs text-gray-900">
                    <Banknote className="w-4 h-4 text-emerald-600" />
                    <span>Cash on Delivery (COD)</span>
                  </div>
                  {paymentMethod === "COD" && (
                    <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-2 leading-relaxed">
                  Pay via cash or UPI directly to the courier executive upon parcel delivery.
                </p>
              </div>
            </div>

            {/* Card Simulator Fields when CARD_TEST selected */}
            {paymentMethod === "CARD_TEST" && (
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono tracking-widest text-indigo-400 uppercase font-bold">
                    Sandbox Card Simulator
                  </span>
                  <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-mono">
                    VISA / MC Test
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <label className="text-[10px] text-gray-400 uppercase">Card Number</label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase">Expiry</label>
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400 uppercase">CVV</label>
                      <input
                        type="password"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        maxLength={4}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Order Confirmation Summary */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-5">
            <h3 className="text-base font-bold text-gray-900 pb-3 border-b border-gray-100">
              Review Items ({items.length})
            </h3>

            {/* Items mini list */}
            <div className="space-y-3 max-h-60 overflow-y-auto divide-y divide-gray-50">
              {items.map((it) => (
                <div key={it.id} className="pt-2 flex items-center gap-3 text-xs">
                  <img src={it.imageUrl} alt="" className="w-10 h-10 object-cover rounded-lg border border-gray-100 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{it.productName}</p>
                    <p className="text-[10px] text-gray-400">Qty: {it.quantity}</p>
                  </div>
                  <span className="font-bold text-gray-900">{formatPrice(it.itemSubtotal)}</span>
                </div>
              ))}
            </div>

            {/* Calculations */}
            <div className="space-y-2 text-xs text-gray-600 border-t border-gray-100 pt-3">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Coupon Discount ({coupon?.code})</span>
                  <span>-{formatPrice(discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{shipping === 0 ? <strong className="text-emerald-600">FREE</strong> : formatPrice(shipping)}</span>
              </div>
              <div className="flex justify-between border-t border-gray-100 pt-2 text-sm font-black text-gray-900">
                <span>Total Payable</span>
                <span className="text-xl text-indigo-700">{formatPrice(total)}</span>
              </div>
            </div>

            {/* Place Order CTA */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-emerald-600/20 text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50"
            >
              {submitting ? "Confirming Order..." : "Place Order & Pay"}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-2 text-[10px] text-gray-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Zero Risk Sandbox Demo • Real Database Updates</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
