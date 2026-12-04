"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Filter,
  SlidersHorizontal,
  Star,
  RotateCcw,
  Check,
  ChevronLeft,
  ChevronRight,
  PackageX,
} from "lucide-react";
import ProductCard from "@/components/ui/ProductCard";
import type { ApiProductListItem } from "@/types/api";

const CATEGORIES = [
  { name: "All Categories", slug: "" },
  { name: "Electronics", slug: "electronics" },
  { name: "Fashion", slug: "fashion" },
  { name: "Footwear", slug: "footwear" },
  { name: "Home & Kitchen", slug: "home-kitchen" },
  { name: "Beauty", slug: "beauty" },
  { name: "Accessories", slug: "accessories" },
  { name: "Books", slug: "books" },
];

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const querySearch = searchParams.get("search") || "";
  const queryCategory = searchParams.get("category") || "";
  const queryBrand = searchParams.get("brand") || "";
  const queryMinPrice = searchParams.get("minPrice") || "";
  const queryMaxPrice = searchParams.get("maxPrice") || "";
  const queryRating = searchParams.get("rating") || "";
  const queryInStock = searchParams.get("inStock") === "true";
  const querySort = searchParams.get("sort") || "featured";
  const queryPage = parseInt(searchParams.get("page") || "1", 10);

  const [products, setProducts] = useState<ApiProductListItem[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Local filter states for interactive inputs
  const [searchInput, setSearchInput] = useState(querySearch);
  const [selectedCategory, setSelectedCategory] = useState(queryCategory);
  const [selectedBrand, setSelectedBrand] = useState(queryBrand);
  const [minPrice, setMinPrice] = useState(queryMinPrice);
  const [maxPrice, setMaxPrice] = useState(queryMaxPrice);
  const [rating, setRating] = useState(queryRating);
  const [inStockOnly, setInStockOnly] = useState(queryInStock);
  const [sortBy, setSortBy] = useState(querySort);

  // When the URL changes (back/forward, links), reset the filter inputs to match it.
  // Done during render (React's "adjust state when a prop changes" pattern), not in an effect.
  const queryKey = searchParams.toString();
  const [syncedQueryKey, setSyncedQueryKey] = useState(queryKey);
  if (queryKey !== syncedQueryKey) {
    setSyncedQueryKey(queryKey);
    setSearchInput(querySearch);
    setSelectedCategory(queryCategory);
    setSelectedBrand(queryBrand);
    setMinPrice(queryMinPrice);
    setMaxPrice(queryMaxPrice);
    setRating(queryRating);
    setInStockOnly(queryInStock);
    setSortBy(querySort);
  }

  useEffect(() => {
    async function fetchProducts() {
      setLoading(true);
      const params = new URLSearchParams();
      if (querySearch) params.set("search", querySearch);
      if (queryCategory) params.set("category", queryCategory);
      if (queryBrand) params.set("brand", queryBrand);
      if (queryMinPrice) params.set("minPrice", queryMinPrice);
      if (queryMaxPrice) params.set("maxPrice", queryMaxPrice);
      if (queryRating) params.set("rating", queryRating);
      if (queryInStock) params.set("inStock", "true");
      if (querySort) params.set("sort", querySort);
      params.set("page", queryPage.toString());
      params.set("limit", "12");

      try {
        const res = await fetch(`/api/products?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setProducts(data.products || []);
          setPagination(data.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 });
          if (data.brands) setBrands(data.brands);
        }
      } catch (err) {
        console.error("Products error", err);
      } finally {
        setLoading(false);
      }
    }

    fetchProducts();
  }, [
    querySearch,
    queryCategory,
    queryBrand,
    queryMinPrice,
    queryMaxPrice,
    queryRating,
    queryInStock,
    querySort,
    queryPage,
  ]);

  const applyFilters = () => {
    const params = new URLSearchParams();
    if (searchInput.trim()) params.set("search", searchInput.trim());
    if (selectedCategory) params.set("category", selectedCategory);
    if (selectedBrand) params.set("brand", selectedBrand);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (rating) params.set("rating", rating);
    if (inStockOnly) params.set("inStock", "true");
    if (sortBy) params.set("sort", sortBy);
    params.set("page", "1");

    router.push(`/products?${params.toString()}`);
    setMobileFilterOpen(false);
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setSelectedCategory("");
    setSelectedBrand("");
    setMinPrice("");
    setMaxPrice("");
    setRating("");
    setInStockOnly(false);
    setSortBy("featured");
    router.push("/products");
    setMobileFilterOpen(false);
  };

  const goToPage = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", newPage.toString());
    router.push(`/products?${params.toString()}`);
  };

  const hasActiveFilters =
    querySearch ||
    queryCategory ||
    queryBrand ||
    queryMinPrice ||
    queryMaxPrice ||
    queryRating ||
    queryInStock;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Top Header & Sort Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            {queryCategory
              ? `${queryCategory.charAt(0).toUpperCase() + queryCategory.slice(1)} Catalogue`
              : querySearch
              ? `Search results for "${querySearch}"`
              : "All Products"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Showing {products.length} of {pagination.total} products
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Mobile Filter Toggle */}
          <button
            onClick={() => setMobileFilterOpen(true)}
            className="md:hidden flex items-center gap-1.5 px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 shadow-xs"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters {hasActiveFilters && "• Active"}
          </button>

          {/* Sort dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-medium hidden sm:inline">Sort By:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                const params = new URLSearchParams(searchParams.toString());
                params.set("sort", e.target.value);
                router.push(`/products?${params.toString()}`);
              }}
              className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Customer Rating</option>
              <option value="popular">Most Popular</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Layout: Sidebar Filters + Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pt-8">
        {/* Desktop Sidebar Filters */}
        <aside className={`${mobileFilterOpen ? "block" : "hidden"} md:block space-y-6 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs h-fit sticky top-24`}>
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <h3 className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
              <Filter className="w-4 h-4 text-indigo-600" />
              Filter Catalog
            </h3>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="text-xs text-rose-600 hover:underline font-semibold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          {/* Categories */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Categories</label>
            <div className="space-y-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    const params = new URLSearchParams(searchParams.toString());
                    if (cat.slug) params.set("category", cat.slug);
                    else params.delete("category");
                    params.set("page", "1");
                    router.push(`/products?${params.toString()}`);
                  }}
                  className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg transition-colors flex items-center justify-between ${
                    selectedCategory === cat.slug
                      ? "bg-indigo-50 text-indigo-700 font-bold"
                      : "text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <span>{cat.name}</span>
                  {selectedCategory === cat.slug && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Price (₹)</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Min"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="w-1/2 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs"
              />
              <span className="text-gray-400 text-xs">-</span>
              <input
                type="number"
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-1/2 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Brands */}
          {brands.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Brand</label>
              <select
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-800"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Rating */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Min Rating</label>
            <div className="space-y-1">
              {[4.5, 4.0, 3.5].map((stars) => (
                <button
                  key={stars}
                  onClick={() => setRating(rating === stars.toString() ? "" : stars.toString())}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                    rating === stars.toString()
                      ? "bg-amber-50 text-amber-900 font-bold"
                      : "text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center gap-1 text-amber-500 font-semibold">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    <span>{stars}★ & above</span>
                  </div>
                  {rating === stars.toString() && <Check className="w-3.5 h-3.5 text-amber-600" />}
                </button>
              ))}
            </div>
          </div>

          {/* In Stock Toggle */}
          <div className="pt-2 border-t border-gray-100">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-gray-700 font-medium">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>In-Stock Items Only</span>
            </label>
          </div>

          {/* Apply Button */}
          <button
            onClick={applyFilters}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl text-xs uppercase tracking-wider shadow-sm transition-colors"
          >
            Apply Filters
          </button>
        </aside>

        {/* Product Grid Area */}
        <main className="md:col-span-3 space-y-8">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-4 border border-gray-100 animate-pulse space-y-3">
                  <div className="aspect-square bg-gray-200 rounded-xl" />
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                  <div className="h-4 bg-gray-200 rounded w-full" />
                  <div className="h-6 bg-gray-200 rounded w-1/3" />
                </div>
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 p-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto text-gray-400">
                <PackageX className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">No matching products found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Try relaxing your filter criteria, searching for a broader term like &quot;headphones&quot;, or asking our AI concierge.
              </p>
              <button
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear All Filters
              </button>
            </div>
          )}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-6 border-t border-gray-100">
              <button
                onClick={() => goToPage(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {[...Array(pagination.totalPages)].map((_, i) => {
                const pNum = i + 1;
                return (
                  <button
                    key={pNum}
                    onClick={() => goToPage(pNum)}
                    className={`w-9 h-9 rounded-xl text-xs font-bold transition-colors ${
                      pagination.page === pNum
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "border border-gray-200 hover:bg-gray-50 text-gray-700"
                    }`}
                  >
                    {pNum}
                  </button>
                );
              })}

              <button
                onClick={() => goToPage(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading catalog...</div>}>
      <ProductsContent />
    </Suspense>
  );
}
