"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Package,
  Truck,
} from "lucide-react";

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("orderNumber") || "SHP-2025-XXXX";

  return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-8">
      {/* Success Badge */}
      <div className="relative inline-flex items-center justify-center">
        <div className="w-24 h-24 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border-4 border-emerald-100 shadow-xl animate-scale-in">
          <CheckCircle2 className="w-12 h-12" />
        </div>
      </div>

      <div className="space-y-3">
        <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full uppercase tracking-wider">
          Order Confirmed & Payment Verified
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight">
          Thank you for shopping with Shopizo!
        </h1>
        <p className="text-sm text-gray-600 max-w-lg mx-auto leading-relaxed">
          Your order has been recorded in our fulfillment database. Our warehouse team is currently preparing your package for dispatch.
        </p>
      </div>

      {/* Order Details Card */}
      <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 shadow-sm max-w-lg mx-auto text-left space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Your Order Reference</span>
            <p className="text-lg font-black text-indigo-700 font-mono">#{orderNumber}</p>
          </div>
          <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
            CONFIRMED
          </span>
        </div>

        <div className="space-y-2.5 text-xs text-gray-600">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <Truck className="w-4 h-4 text-indigo-600" />
              Delivery Carrier
            </span>
            <span className="font-bold text-gray-900">Shopizo Express</span>
          </div>

          <div className="flex items-center justify-between">
            <span>Estimated Delivery</span>
            <span className="font-bold text-gray-900">2–4 Business Days</span>
          </div>

          <div className="flex items-center justify-between">
            <span>Live Support Assistant</span>
            <span className="font-bold text-emerald-600">Available 24/7 on website</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href={`/orders/${orderNumber}`}
          className="w-full sm:w-auto px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-600/20 text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
        >
          <Package className="w-4 h-4" />
          Track Order Live
        </Link>

        <Link
          href="/orders"
          className="w-full sm:w-auto px-6 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
        >
          View All Orders
        </Link>

        <Link
          href="/products"
          className="w-full sm:w-auto px-6 py-3.5 border border-gray-200 hover:border-gray-300 text-gray-700 font-semibold rounded-2xl text-xs flex items-center justify-center gap-1"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading order receipt...</div>}>
      <ConfirmationContent />
    </Suspense>
  );
}
