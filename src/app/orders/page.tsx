"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Package,
  Truck,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import type { ApiOrder } from "@/types/api";
import { formatPrice, formatDate } from "@/lib/utils";

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "DELIVERED" | "CANCELLED">("ALL");

  useEffect(() => {
    async function loadOrders() {
      try {
        const res = await fetch("/api/orders");
        if (res.ok) {
          const data = await res.json();
          setOrders(data.orders || []);
        }
      } catch (err) {
        console.error("Orders error", err);
      } finally {
        setLoading(false);
      }
    }

    // Signed-out visitors see the sign-in prompt below, so only load for signed-in users.
    if (user) {
      loadOrders();
    }
  }, [user]);

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Package className="w-12 h-12 text-indigo-600 mx-auto" />
        <h2 className="text-2xl font-bold text-gray-900">Sign in to View Your Orders</h2>
        <p className="text-xs text-gray-500">Sign in with your email to view live shipments and order history.</p>
        <Link href="/login?redirect=/orders" className="inline-block px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => {
    if (filter === "ACTIVE") {
      return ["AWAITING_PAYMENT", "PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY"].includes(o.status);
    }
    if (filter === "DELIVERED") {
      return o.status === "DELIVERED";
    }
    if (filter === "CANCELLED") {
      return ["CANCELLED", "CANCELLATION_REQUESTED", "RETURNED", "RETURN_REQUESTED"].includes(o.status);
    }
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "AWAITING_PAYMENT":
        return <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">PAYMENT PENDING</span>;
      case "DELIVERED":
        return <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">DELIVERED</span>;
      case "SHIPPED":
      case "OUT_FOR_DELIVERY":
        return <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">IN TRANSIT</span>;
      case "CANCELLED":
        return <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">CANCELLED</span>;
      case "RETURN_REQUESTED":
        return <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">RETURN REQUESTED</span>;
      default:
        return <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">{status}</span>;
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight">
            Order History & Shipments
          </h1>
          <p className="text-xs text-gray-500 mt-1">Track packages, manage returns, or download invoices</p>
        </div>

        {/* Filter Tabs */}
        <div className="inline-flex bg-gray-100 p-1.5 rounded-2xl gap-1 shrink-0 text-xs font-bold">
          <button
            onClick={() => setFilter("ALL")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              filter === "ALL" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            All ({orders.length})
          </button>
          <button
            onClick={() => setFilter("ACTIVE")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              filter === "ACTIVE" ? "bg-white text-indigo-600 shadow-xs" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            In-Transit
          </button>
          <button
            onClick={() => setFilter("DELIVERED")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              filter === "DELIVERED" ? "bg-white text-emerald-600 shadow-xs" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            Delivered
          </button>
          <button
            onClick={() => setFilter("CANCELLED")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              filter === "CANCELLED" ? "bg-white text-rose-600 shadow-xs" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            Cancelled / Returns
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-3xl p-6 border border-gray-100 animate-pulse h-36" />
          ))}
        </div>
      ) : filteredOrders.length > 0 ? (
        <div className="space-y-4">
          {filteredOrders.map((ord) => (
            <div
              key={ord.id}
              className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs hover:shadow-md transition-shadow flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
            >
              {/* Order Info & Items */}
              <div className="space-y-3 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono font-bold text-sm text-indigo-700">
                    #{ord.orderNumber}
                  </span>
                  {getStatusBadge(ord.status)}
                  <span className="text-xs text-gray-400">
                    Placed on {formatDate(ord.createdAt)}
                  </span>
                </div>

                {/* Items preview */}
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
                  {ord.items &&
                    ord.items.map((it) => (
                      <div key={it.id} className="flex items-center gap-2 bg-gray-50 border border-gray-100 p-1.5 rounded-xl shrink-0">
                        <img src={it.imageUrl} alt="" className="w-10 h-10 object-cover rounded-lg" />
                        <div className="text-xs max-w-[140px] truncate">
                          <p className="font-semibold text-gray-900 truncate">{it.productName}</p>
                          <p className="text-[10px] text-gray-400">Qty: {it.quantity}</p>
                        </div>
                      </div>
                    ))}
                </div>

                {ord.trackingNumber && (
                  <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-indigo-600" />
                    Courier: <strong>{ord.carrier}</strong> (AWB: <span className="font-mono">{ord.trackingNumber}</span>)
                  </p>
                )}
              </div>

              {/* Total & Action Link */}
              <div className="flex md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-4 shrink-0 pt-4 md:pt-0 border-t md:border-t-0 border-gray-100">
                <div className="text-left md:text-right">
                  <span className="text-[10px] text-gray-400 uppercase block font-semibold">Total Paid</span>
                  <span className="text-lg font-black text-gray-950">{formatPrice(ord.total)}</span>
                </div>

                <Link
                  href={`/orders/${ord.orderNumber}`}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  Track & Manage
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 p-8 space-y-4">
          <Package className="w-12 h-12 text-gray-300 mx-auto" />
          <h3 className="text-base font-bold text-gray-900">No orders found in this category</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            Discover thousands of top deals and premium gear in our catalog.
          </p>
          <Link
            href="/products"
            className="inline-block px-6 py-2.5 bg-indigo-600 text-white text-xs font-bold rounded-xl"
          >
            Start Shopping
          </Link>
        </div>
      )}
    </div>
  );
}
