"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  ShieldCheck,
  Truck,
  Tag,
  ShoppingBag,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { formatPrice } from "@/lib/utils";
import { SHOPIZO_POLICIES } from "@/lib/ai/knowledgeBase";

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    items,
    subtotal,
    shipping,
    discount,
    total,
    itemCount,
    coupon,
    updateQuantity,
    removeFromCart,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const freeShippingThreshold = SHOPIZO_POLICIES.shipping.freeShippingThreshold;
  const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const freeShippingPercent = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCodeInput.trim()) return;
    setApplyingCoupon(true);
    await applyCoupon(couponCodeInput.trim());
    setApplyingCoupon(false);
  };

  const handleCheckoutClick = () => {
    if (!user) {
      router.push("/login?redirect=/checkout");
    } else {
      router.push("/checkout");
    }
  };

  if (!user && items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Your Shopping Cart is Empty</h2>
        <p className="text-sm text-gray-500 max-w-md mx-auto">
          Please sign in to view your saved items or browse our curated catalog to start shopping.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/login?redirect=/cart"
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold"
          >
            Sign In to Account
          </Link>
          <Link
            href="/products"
            className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold"
          >
            Explore Catalog
          </Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900">Your Shopping Cart is Empty</h2>
        <p className="text-sm text-gray-500 max-w-md mx-auto">
          Looks like you haven&apos;t added any items yet. Discover trending deals and audio gear today!
        </p>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md hover:bg-indigo-700 transition-colors"
        >
          Explore Catalog Now
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight">
          Shopping Cart ({itemCount} {itemCount === 1 ? "Item" : "Items"})
        </h1>
        <p className="text-xs text-gray-500 mt-1">Review your items before proceeding to checkout</p>
      </div>

      {/* Free Shipping Progress Meter */}
      <div className="bg-white rounded-2xl border border-indigo-100 p-4 shadow-xs">
        <div className="flex items-center justify-between text-xs font-bold mb-2">
          <div className="flex items-center gap-1.5 text-indigo-700">
            <Truck className="w-4 h-4" />
            {amountToFreeShipping > 0 ? (
              <span>Add <strong>{formatPrice(amountToFreeShipping)}</strong> more for FREE Express Shipping!</span>
            ) : (
              <span className="text-emerald-600 flex items-center gap-1">
                🎉 You have qualified for FREE Express Shipping!
              </span>
            )}
          </div>
          <span className="text-gray-400 font-medium">{freeShippingPercent}%</span>
        </div>
        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-amber-500 rounded-full transition-all duration-500"
            style={{ width: `${freeShippingPercent}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Cart Items List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs divide-y divide-gray-100 overflow-hidden">
            {items.map((it) => (
              <div key={it.id} className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <Link href={`/products/${it.productSlug}`} className="shrink-0 w-20 h-20 rounded-2xl overflow-hidden bg-gray-50 border border-gray-100">
                  <img src={it.imageUrl} alt={it.productName} className="w-full h-full object-cover" />
                </Link>

                <div className="flex-1 min-w-0 space-y-1">
                  <Link
                    href={`/products/${it.productSlug}`}
                    className="text-sm font-bold text-gray-900 hover:text-indigo-600 line-clamp-1"
                  >
                    {it.productName}
                  </Link>
                  {it.variantName && (
                    <p className="text-xs text-gray-500">Option: {it.variantName}</p>
                  )}
                  <p className="text-xs font-bold text-indigo-600">{formatPrice(it.unitPrice)} each</p>
                </div>

                {/* Quantity Controls */}
                <div className="flex items-center justify-between w-full sm:w-auto gap-6 mt-2 sm:mt-0">
                  <div className="inline-flex items-center border border-gray-200 rounded-xl bg-gray-50">
                    <button
                      onClick={() => updateQuantity(it.id, it.quantity - 1)}
                      className="p-1.5 text-gray-600 hover:bg-white rounded-l-xl"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-xs font-bold text-gray-900">{it.quantity}</span>
                    <button
                      onClick={() => updateQuantity(it.id, it.quantity + 1)}
                      disabled={it.quantity >= it.availableStock}
                      className="p-1.5 text-gray-600 hover:bg-white rounded-r-xl disabled:opacity-30"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="text-sm font-black text-gray-950 w-20 text-right">
                    {formatPrice(it.itemSubtotal)}
                  </span>

                  <button
                    onClick={() => removeFromCart(it.id)}
                    className="p-2 text-gray-400 hover:text-rose-600 rounded-lg transition-colors"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <Link
              href="/products"
              className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
            >
              ← Continue Shopping
            </Link>
          </div>
        </div>

        {/* Right Column: Order Summary & Coupon */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
            <h3 className="text-base font-bold text-gray-900 pb-3 border-b border-gray-100">
              Order Summary
            </h3>

            {/* Coupon Code Box */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Apply Promo Code</label>
              {coupon ? (
                <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                  <div>
                    <span className="font-bold text-emerald-800">{coupon.code}</span>
                    <p className="text-[10px] text-emerald-600">Saved {formatPrice(coupon.discountAmount)}</p>
                  </div>
                  <button
                    onClick={removeCoupon}
                    className="text-rose-600 hover:underline font-semibold text-xs"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="e.g. SUPERDEAL20"
                      value={couponCodeInput}
                      onChange={(e) => setCouponCodeInput(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs uppercase font-mono font-semibold"
                    />
                    <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                  <button
                    type="submit"
                    disabled={applyingCoupon || !couponCodeInput.trim()}
                    className="px-4 py-2 bg-gray-900 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    Apply
                  </button>
                </form>
              )}
            </div>

            {/* Calculation Lines */}
            <div className="space-y-2.5 text-xs text-gray-600 border-t border-gray-100 pt-4">
              <div className="flex justify-between">
                <span>Subtotal ({itemCount} items)</span>
                <span className="font-semibold text-gray-900">{formatPrice(subtotal)}</span>
              </div>

              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Coupon Discount</span>
                  <span>-{formatPrice(discount)}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Estimated Shipping</span>
                <span className="font-semibold text-gray-900">
                  {shipping === 0 ? <span className="text-emerald-600 font-bold">FREE</span> : formatPrice(shipping)}
                </span>
              </div>

              <div className="flex justify-between border-t border-gray-100 pt-3 text-sm">
                <span className="font-black text-gray-900">Grand Total</span>
                <span className="font-black text-xl text-indigo-700">{formatPrice(total)}</span>
              </div>
            </div>

            {/* Checkout CTA */}
            <button
              onClick={handleCheckoutClick}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-indigo-600/20 text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-gray-400 pt-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>256-Bit Bank Grade SSL Encrypted Checkout</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
