"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Package,
  Users,
  AlertTriangle,
  Plus,
  Trash2,
  RotateCcw,
  ShieldCheck,
  ExternalLink,
  Headphones,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { formatPrice, formatDate } from "@/lib/utils";
import { toast } from "sonner";
import type { ApiAdminOrder, ApiAdminProduct, ApiAdminStats, ApiCoupon } from "@/types/api";

interface AdminData {
  stats: ApiAdminStats | null;
  products: ApiAdminProduct[];
  orders: ApiAdminOrder[];
  coupons: ApiCoupon[];
}

/** Everything the admin console shows. Sections that fail to load come back empty. */
async function fetchAdminData(): Promise<AdminData | null> {
  try {
    const [statsRes, prodRes, ordRes, coupRes] = await Promise.all([
      fetch("/api/admin/stats"),
      fetch("/api/admin/products"),
      fetch("/api/admin/orders"),
      fetch("/api/admin/coupons"),
    ]);
    return {
      stats: statsRes.ok ? (await statsRes.json()).stats : null,
      products: prodRes.ok ? (await prodRes.json()).products || [] : [],
      orders: ordRes.ok ? (await ordRes.json()).orders || [] : [],
      coupons: coupRes.ok ? (await coupRes.json()).coupons || [] : [],
    };
  } catch (err) {
    console.error(err);
    return null;
  }
}
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<"overview" | "products" | "orders" | "coupons">("overview");
  const [stats, setStats] = useState<ApiAdminStats | null>(null);
  const [products, setProducts] = useState<ApiAdminProduct[]>([]);
  const [orders, setOrders] = useState<ApiAdminOrder[]>([]);
  const [coupons, setCoupons] = useState<ApiCoupon[]>([]);

  // New product form states
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [newProdName, setNewProdName] = useState("");
  const [newProdBrand, setNewProdBrand] = useState("");
  const [newProdPrice, setNewProdPrice] = useState("");
  const [newProdComparePrice, setNewProdComparePrice] = useState("");
  const [newProdStock, setNewProdStock] = useState("50");
  const [newProdImage, setNewProdImage] = useState("");
  const [newProdDesc, setNewProdDesc] = useState("");

  // New coupon form states
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponType] = useState<"PERCENT" | "FIXED">("PERCENT"); // no type selector in the form yet
  const [newCouponVal, setNewCouponVal] = useState("10");
  const [newCouponMinOrder, setNewCouponMinOrder] = useState("999");

  const showAdminData = (data: AdminData | null) => {
    if (data) {
      setStats(data.stats);
      setProducts(data.products);
      setOrders(data.orders);
      setCoupons(data.coupons);
    } else {
      toast.error("Failed to load admin data");
    }
  };

  // Used by the Refresh button and after every admin change
  const loadAllAdminData = async () => {
    showAdminData(await fetchAdminData());
  };

  // Non-admins are shown the access-denied screen below, so only admins load data.
  const isAdmin = user?.role === "ADMIN";
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    fetchAdminData().then((data) => {
      if (!active) return;
      if (data) {
        setStats(data.stats);
        setProducts(data.products);
        setOrders(data.orders);
        setCoupons(data.coupons);
      } else {
        toast.error("Failed to load admin data");
      }
    });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  // Handle Create Product
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Find category ID from existing products or seed
      const catId = products[0]?.categoryId || "cat_default";

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProdName,
          brand: newProdBrand,
          price: newProdPrice,
          compareAtPrice: newProdComparePrice,
          stock: newProdStock,
          categoryId: catId,
          description: newProdDesc,
          images: [newProdImage || "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80"],
        }),
      });

      if (res.ok) {
        toast.success("New product added to catalog!");
        setProductModalOpen(false);
        setNewProdName("");
        setNewProdPrice("");
        setNewProdBrand("");
        await loadAllAdminData();
      } else {
        toast.error("Failed to create product");
      }
    } catch {
      toast.error("Network error");
    }
  };

  // Handle Delete Product
  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      const res = await fetch(`/api/admin/products?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Product deleted");
        await loadAllAdminData();
      }
    } catch {
      toast.error("Failed to delete product");
    }
  };

  // Handle Update Order Status
  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          status,
          location: "Shopizo Logistics Hub",
          description: `Consignment marked ${status} by administrator.`,
        }),
      });

      if (res.ok) {
        toast.success(`Order marked as ${status}`);
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Could not update order");
      }
      await loadAllAdminData(); // also resets the dropdown if the change was refused
    } catch {
      toast.error("Network error");
    }
  };

  // Handle Create Coupon
  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCouponCode,
          discountType: newCouponType,
          discountValue: newCouponVal,
          minOrderValue: newCouponMinOrder,
        }),
      });

      if (res.ok) {
        toast.success("Coupon code created!");
        setCouponModalOpen(false);
        setNewCouponCode("");
        await loadAllAdminData();
      }
    } catch {
      toast.error("Failed to create coupon");
    }
  };

  // Handle Delete Coupon
  const handleDeleteCoupon = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/coupons?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Coupon deleted");
        await loadAllAdminData();
      }
    } catch {
      toast.error("Failed to delete coupon");
    }
  };

  if (!authLoading && (!user || user.role !== "ADMIN")) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold text-gray-900">Administrator Access Required</h2>
        <p className="text-xs text-gray-500">
          Only authorized Shopizo administrators can access this console. Please sign in with admin credentials.
        </p>
        <Link href="/login" className="inline-block px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold">
          Sign In as Admin
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-950 flex items-center gap-2">
            <span>Shopizo Admin Console</span>
            <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full uppercase">
              Admin
            </span>
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Store performance metrics, live catalog control, and shipment operations
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/support-dashboard"
            className="px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <Headphones className="w-4 h-4" />
            Support Agent Desk
          </Link>
          <button
            onClick={loadAllAdminData}
            className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Main Tab Nav */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-3 overflow-x-auto text-xs font-bold">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === "overview" ? "bg-indigo-600 text-white shadow-xs" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          Analytics Overview
        </button>
        <button
          onClick={() => setActiveTab("products")}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === "products" ? "bg-indigo-600 text-white shadow-xs" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          Products & Inventory ({products.length})
        </button>
        <button
          onClick={() => setActiveTab("orders")}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === "orders" ? "bg-indigo-600 text-white shadow-xs" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          Order Fulfillment ({orders.length})
        </button>
        <button
          onClick={() => setActiveTab("coupons")}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === "coupons" ? "bg-indigo-600 text-white shadow-xs" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          Discounts & Coupons ({coupons.length})
        </button>
      </div>

      {/* Tab 1: Overview & Metrics */}
      {activeTab === "overview" && stats && (
        <div className="space-y-8">
          {/* 4 Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                Total Gross Sales
              </span>
              <p className="text-2xl sm:text-3xl font-black text-gray-950">
                {formatPrice(stats.totalSales)}
              </p>
              <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                Live Revenue Captured
              </span>
            </div>

            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                Total Orders Placed
              </span>
              <p className="text-2xl sm:text-3xl font-black text-gray-950">
                {stats.totalOrders}
              </p>
              <span className="text-[11px] font-semibold text-indigo-600 flex items-center gap-1">
                <Package className="w-3.5 h-3.5" />
                Database Verified
              </span>
            </div>

            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                Registered Shoppers
              </span>
              <p className="text-2xl sm:text-3xl font-black text-gray-950">
                {stats.totalCustomers}
              </p>
              <span className="text-[11px] font-semibold text-gray-500 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                Customer Accounts
              </span>
            </div>

            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                Active Support Cases
              </span>
              <p className="text-2xl sm:text-3xl font-black text-amber-600">
                {stats.openTicketsCount}
              </p>
              <Link href="/support-dashboard" className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1">
                Manage in Desk →
              </Link>
            </div>
          </div>

          {/* Revenue Chart */}
          {stats.revenueChart && stats.revenueChart.length > 0 && (
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-gray-900">Revenue Over Last 7 Days (₹ in thousands)</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.revenueChart}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Revenue"]}
                      contentStyle={{ backgroundColor: "#0f172a", borderRadius: "12px", color: "#fff", fontSize: "11px" }}
                    />
                    <Bar dataKey="revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Low Stock Alerts */}
          {stats.lowStockProducts && stats.lowStockProducts.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-3xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Inventory Low Stock Alerts</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {stats.lowStockProducts.map((p) => (
                  <div key={p.id} className="bg-white p-3.5 rounded-2xl border border-amber-100 text-xs space-y-1">
                    <p className="font-bold text-gray-900 truncate">{p.name}</p>
                    <p className="text-gray-500 font-mono text-[11px]">SKU: {p.sku}</p>
                    <p className="text-amber-700 font-bold">Only {p.stock} units remaining</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Products Control */}
      {activeTab === "products" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-gray-900">Manage Catalog Products</h3>
            <button
              onClick={() => setProductModalOpen(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Add New Product
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase font-semibold">
                  <tr>
                    <th className="p-4">Product</th>
                    <th className="p-4">Brand</th>
                    <th className="p-4">Price</th>
                    <th className="p-4">Stock</th>
                    <th className="p-4">Rating</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="p-4 flex items-center gap-3">
                        <img src={p.images[0]} alt="" className="w-10 h-10 object-cover rounded-xl border border-gray-100 shrink-0" />
                        <div>
                          <p className="font-bold text-gray-900 max-w-xs truncate">{p.name}</p>
                          <p className="text-[10px] text-gray-400 font-mono">{p.sku}</p>
                        </div>
                      </td>
                      <td className="p-4 font-semibold text-gray-700">{p.brand}</td>
                      <td className="p-4 font-bold text-gray-900">{formatPrice(p.price)}</td>
                      <td className="p-4">
                        <span className={`font-bold ${p.stock <= 20 ? "text-amber-600" : "text-gray-700"}`}>
                          {p.stock} units
                        </span>
                      </td>
                      <td className="p-4 text-amber-500 font-bold">★ {p.rating.toFixed(1)}</td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg transition-colors"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Order Fulfillment */}
      {activeTab === "orders" && (
        <div className="space-y-6">
          <h3 className="text-base font-bold text-gray-900">Order Dispatch & Live Tracking Updates</h3>

          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs divide-y divide-gray-100 overflow-hidden">
            {orders.map((ord) => (
              <div key={ord.id} className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs">
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-indigo-700">#{ord.orderNumber}</span>
                    <span className="font-bold text-gray-900">• {ord.user?.name || "Customer"}</span>
                    <span className="text-[10px] text-gray-400">({ord.user?.email})</span>
                  </div>
                  <p className="text-gray-500">
                    Amount: <strong className="text-gray-900">{formatPrice(ord.total)}</strong> ({ord.paymentMethod}) • Placed: {formatDate(ord.createdAt)}
                  </p>
                  <p className="text-[11px] text-gray-400 font-mono">
                    Tracking: {ord.carrier} - {ord.trackingNumber}
                  </p>
                </div>

                {/* Status Switcher Action */}
                <div className="flex items-center gap-3 shrink-0">
                  <select
                    value={ord.status}
                    onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-indigo-700"
                  >
                    <option value="AWAITING_PAYMENT" disabled>AWAITING_PAYMENT</option>
                    <option value="PENDING">PENDING</option>
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="PROCESSING">PROCESSING</option>
                    <option value="SHIPPED">SHIPPED</option>
                    <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
                    <option value="DELIVERED">DELIVERED</option>
                    <option value="CANCELLED">CANCELLED</option>
                    <option value="REFUNDED">REFUNDED</option>
                  </select>

                  <Link
                    href={`/orders/${ord.orderNumber}`}
                    className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl"
                    title="View live shipment"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Coupons Management */}
      {activeTab === "coupons" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-gray-900">Manage Discount Coupons</h3>
            <button
              onClick={() => setCouponModalOpen(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Create Coupon
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {coupons.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-sm text-indigo-700">{c.code}</span>
                  <button
                    onClick={() => handleDeleteCoupon(c.id)}
                    className="text-gray-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-gray-600">{c.description}</p>
                <div className="pt-2 border-t border-gray-50 flex items-center justify-between text-[11px] text-gray-500">
                  <span>Min: {formatPrice(c.minOrderValue)}</span>
                  <span>Used: {c.usedCount} times</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Create Product */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-gray-900">Add New Product to Store</h3>
            <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-gray-700 block mb-1">Product Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Ultra Bass ANC Headphones"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Brand *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. AuraSound"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Initial Stock *</label>
                  <input
                    type="number"
                    required
                    value={newProdStock}
                    onChange={(e) => setNewProdStock(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="2499"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Original Price (₹)</label>
                  <input
                    type="number"
                    placeholder="4999"
                    value={newProdComparePrice}
                    onChange={(e) => setNewProdComparePrice(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-gray-700 block mb-1">Image URL (Unsplash)</label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={newProdImage}
                  onChange={(e) => setNewProdImage(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>

              <div>
                <label className="font-semibold text-gray-700 block mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs"
                >
                  Publish Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Coupon */}
      {couponModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-base font-bold text-gray-900">Create Promo Coupon</h3>
            <form onSubmit={handleCreateCoupon} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-gray-700 block mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FESTIVE30"
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-mono uppercase font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Discount %</label>
                  <input
                    type="number"
                    required
                    value={newCouponVal}
                    onChange={(e) => setNewCouponVal(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Min Order (₹)</label>
                  <input
                    type="number"
                    required
                    value={newCouponMinOrder}
                    onChange={(e) => setNewCouponMinOrder(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCouponModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs"
                >
                  Create Code
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
