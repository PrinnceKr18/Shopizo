"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowRight,
  Flame,
  Star,
  Zap,
} from "lucide-react";
import ProductCard from "@/components/ui/ProductCard";
import type { ApiProductListItem } from "@/types/api";

const CATEGORIES = [
  {
    name: "Electronics",
    slug: "electronics",
    count: "40+ items",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Fashion",
    slug: "fashion",
    count: "60+ items",
    image: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Footwear",
    slug: "footwear",
    count: "25+ items",
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Home & Kitchen",
    slug: "home-kitchen",
    count: "35+ items",
    image: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Beauty",
    slug: "beauty",
    count: "50+ items",
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Accessories",
    slug: "accessories",
    count: "30+ items",
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Books",
    slug: "books",
    count: "100+ items",
    image: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80",
  },
];

export default function HomePage() {
  const [products, setProducts] = useState<ApiProductListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "deals" | "trending" | "topRated">("all");

  useEffect(() => {
    async function loadFeaturedProducts() {
      try {
        const res = await fetch("/api/products?limit=12");
        if (res.ok) {
          const data = await res.json();
          setProducts(data.products || []);
        }
      } catch (err) {
        console.error("Failed to load homepage products", err);
      } finally {
        setLoading(false);
      }
    }
    loadFeaturedProducts();
  }, []);

  const filteredProducts = products.filter((p) => {
    if (activeTab === "deals") return p.isDeal;
    if (activeTab === "trending") return p.isTrending;
    if (activeTab === "topRated") return p.rating >= 4.8;
    return true;
  });

  return (
    <div className="flex flex-col gap-14 sm:gap-20 pb-20">
      {/* 1. Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white">
        {/* Glow orbs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-amber-300 text-xs font-semibold backdrop-blur-md">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Next-Gen Audio & Smart Living — Up to 50% Off</span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
                Discover More. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-300 to-indigo-300">
                  Shop Smarter.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-gray-300 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Explore curated world-class audio gear, premium apparel, handcrafted leather, and kitchenware with 24/7 AI-powered recommendations and seamless tracking.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
                <Link
                  href="/products"
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black rounded-2xl shadow-xl shadow-amber-500/20 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2 text-sm uppercase tracking-wider"
                >
                  Shop Now
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/products?category=electronics"
                  className="w-full sm:w-auto px-8 py-4 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold rounded-2xl backdrop-blur-md transition-all text-sm flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4 text-amber-400" />
                  View Top Deals
                </Link>
              </div>

              {/* Trust stat pills */}
              <div className="pt-6 border-t border-white/10 grid grid-cols-3 gap-4 text-center sm:text-left">
                <div>
                  <p className="text-2xl font-black text-white">100%</p>
                  <p className="text-xs text-gray-400 font-medium">Genuine Brands</p>
                </div>
                <div>
                  <p className="text-2xl font-black text-amber-400">7-Day</p>
                  <p className="text-xs text-gray-400 font-medium">Hassle-Free Return</p>
                </div>
                <div>
                  <p className="text-2xl font-black text-indigo-400">24/7</p>
                  <p className="text-xs text-gray-400 font-medium">AI Support Concierge</p>
                </div>
              </div>
            </div>

            {/* Right Hero Showcase Product Card */}
            <div className="lg:col-span-5 relative flex justify-center">
              <div className="relative w-full max-w-md bg-gradient-to-b from-white/10 to-white/5 border border-white/20 rounded-3xl p-6 shadow-2xl backdrop-blur-xl group hover:border-amber-400/40 transition-colors">
                <div className="relative aspect-4/3 rounded-2xl overflow-hidden mb-6 bg-slate-900/40">
                  <img
                    src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80"
                    alt="AuraSound Pro Headphones"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute top-3 left-3 bg-amber-500 text-slate-950 text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-md">
                    Featured Deal
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">AuraSound</span>
                    <div className="flex items-center gap-1 text-xs text-amber-300 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                      <span>4.8 (312 reviews)</span>
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-white">
                    AuraSound Pro 45dB ANC Wireless Headphones
                  </h3>

                  <div className="flex items-baseline gap-3 pt-1">
                    <span className="text-2xl font-black text-white">₹4,999</span>
                    <span className="text-sm text-gray-400 line-through">₹8,999</span>
                    <span className="text-xs font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-md">
                      44% OFF
                    </span>
                  </div>

                  <Link
                    href="/products/aurasound-pro-anc-wireless-headphones"
                    className="w-full mt-4 py-3 bg-white text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 hover:bg-amber-400 transition-colors"
                  >
                    View Product Specs
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Category Cards Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              Curated Collections
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Handpicked categories for quality, innovation, and durability
            </p>
          </div>
          <Link
            href="/products"
            className="text-xs sm:text-sm font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
          >
            Explore All Categories
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/products?category=${cat.slug}`}
              className="group relative bg-white rounded-2xl border border-gray-100 p-3 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col items-center text-center overflow-hidden"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden mb-3 bg-gray-50 border-2 border-indigo-50 group-hover:border-indigo-500 transition-colors">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">
                {cat.name}
              </h4>
              <p className="text-[11px] text-gray-400 mt-0.5">{cat.count}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Promotional Promo Banner with Coupon Codes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="relative rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-amber-700 text-white p-6 sm:p-10 shadow-xl overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left z-10">
            <span className="inline-block bg-amber-400 text-slate-950 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
              Flash Coupon
            </span>
            <h3 className="text-2xl sm:text-3xl font-black">
              Save Up to ₹1,000 on Your Order
            </h3>
            <p className="text-xs sm:text-sm text-indigo-100 max-w-lg">
              Apply coupon <code className="bg-black/30 px-2 py-0.5 rounded font-mono font-bold text-amber-300">SUPERDEAL20</code> at checkout for 20% instant savings above ₹1,500.
            </p>
          </div>

          <div className="flex items-center gap-3 z-10 shrink-0">
            <Link
              href="/products"
              className="bg-white text-indigo-900 font-bold px-6 py-3.5 rounded-xl text-xs uppercase tracking-wider shadow-lg hover:bg-amber-300 transition-colors"
            >
              Claim Coupon Now
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Trending & Featured Products Section with Tabs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              Featured Catalog
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Top trending devices, shoes, fashion overshirts, and barista tools
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="inline-flex bg-gray-100 p-1.5 rounded-2xl gap-1 shrink-0">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === "all"
                  ? "bg-white text-gray-900 shadow-xs"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              All Products
            </button>
            <button
              onClick={() => setActiveTab("deals")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                activeTab === "deals"
                  ? "bg-white text-amber-600 shadow-xs"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              Hot Deals
            </button>
            <button
              onClick={() => setActiveTab("trending")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === "trending"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              Trending
            </button>
            <button
              onClick={() => setActiveTab("topRated")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === "topRated"
                  ? "bg-white text-emerald-600 shadow-xs"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              Top Rated ★4.8+
            </button>
          </div>
        </div>

        {/* Products Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl p-4 border border-gray-100 animate-pulse space-y-3">
                <div className="aspect-square bg-gray-200 rounded-xl" />
                <div className="h-4 bg-gray-200 rounded w-2/3" />
                <div className="h-4 bg-gray-200 rounded w-full" />
                <div className="h-6 bg-gray-200 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-3xl border border-gray-100 p-8">
            <p className="text-gray-500 text-sm">No items matching this filter right now.</p>
          </div>
        )}
      </section>

      {/* 5. Customer Testimonials */}
      <section className="bg-gray-100/70 py-16 border-y border-gray-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              Loved by 50,000+ Happy Shoppers
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-2">
              Real reviews from verified buyers across India
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-3">
              <div className="flex items-center gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <h4 className="font-bold text-sm text-gray-900">“Phenomenal sound and active noise cancel”</h4>
              <p className="text-xs text-gray-600 leading-relaxed">
                Bought the AuraSound Pro headphones. Silenced airline drone completely and battery lasted all week. The AI assistant helped track the parcel right to my doorstep.
              </p>
              <div className="pt-2 flex items-center gap-2.5 border-t border-gray-50">
                <img
                  src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80"
                  alt="Rahul Sharma"
                  className="w-8 h-8 rounded-full object-cover"
                />
                <div>
                  <p className="text-xs font-bold text-gray-900">Rahul Sharma</p>
                  <p className="text-[10px] text-gray-400">Verified Buyer • Bengaluru</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-3">
              <div className="flex items-center gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <h4 className="font-bold text-sm text-gray-900">“Quick delivery & flawless packaging”</h4>
              <p className="text-xs text-gray-600 leading-relaxed">
                Ordered the Velocity Nitro running shoes. Arrived in 2 days in Mumbai. The cushioning is springy and premium. Best e-commerce checkout I have used this year!
              </p>
              <div className="pt-2 flex items-center gap-2.5 border-t border-gray-50">
                <img
                  src="https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&auto=format&fit=crop&q=80"
                  alt="Priya Patel"
                  className="w-8 h-8 rounded-full object-cover"
                />
                <div>
                  <p className="text-xs font-bold text-gray-900">Priya Patel</p>
                  <p className="text-[10px] text-gray-400">Verified Buyer • Mumbai</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-3">
              <div className="flex items-center gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <h4 className="font-bold text-sm text-gray-900">“Intelligent customer support assistant”</h4>
              <p className="text-xs text-gray-600 leading-relaxed">
                I wanted to know if the espresso maker had a milk wand. I asked the floating assistant and within 2 seconds it showed the exact specs and recommended beans!
              </p>
              <div className="pt-2 flex items-center gap-2.5 border-t border-gray-50">
                <img
                  src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&auto=format&fit=crop&q=80"
                  alt="Ankit Deshmukh"
                  className="w-8 h-8 rounded-full object-cover"
                />
                <div>
                  <p className="text-xs font-bold text-gray-900">Ankit Deshmukh</p>
                  <p className="text-[10px] text-gray-400">Verified Buyer • Pune</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
