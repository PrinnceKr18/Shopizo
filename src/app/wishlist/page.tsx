"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import type { ApiWishlistItem } from "@/types/api";
import ProductCard from "@/components/ui/ProductCard";

export default function WishlistPage() {
  const { user, loading: authLoading } = useAuth();
  const [wishlistItems, setWishlistItems] = useState<ApiWishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadWishlist() {
      try {
        const res = await fetch("/api/wishlist");
        if (res.ok) {
          const data = await res.json();
          setWishlistItems(data.wishlist || []);
        }
      } catch (err) {
        console.error("Wishlist error", err);
      } finally {
        setLoading(false);
      }
    }

    // Signed-out visitors see the sign-in prompt below, so only load for signed-in users.
    if (user) {
      loadWishlist();
    }
  }, [user]);

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Heart className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-2xl font-bold text-gray-900">Sign in to View Your Wishlist</h2>
        <p className="text-xs text-gray-500">Keep track of items you love and buy them when ready.</p>
        <Link href="/login?redirect=/wishlist" className="inline-block px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-8">
      <div className="flex items-center justify-between pb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight">
            My Wishlist ({wishlistItems.length})
          </h1>
          <p className="text-xs text-gray-500 mt-1">Products you have saved for later</p>
        </div>
        <Link href="/products" className="text-xs font-bold text-indigo-600 hover:underline">
          Explore More Products →
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="aspect-square bg-gray-100 rounded-3xl animate-pulse" />
          ))}
        </div>
      ) : wishlistItems.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {wishlistItems.map((w) => (
            <ProductCard key={w.id} product={w.product} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 p-8 space-y-4">
          <Heart className="w-12 h-12 text-gray-300 mx-auto" />
          <h3 className="text-base font-bold text-gray-900">Your wishlist is currently empty</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            Click the heart icon on any product in our catalog to save it to your wishlist.
          </p>
          <Link
            href="/products"
            className="inline-block px-6 py-2.5 bg-indigo-600 text-white text-xs font-bold rounded-xl"
          >
            Discover Products
          </Link>
        </div>
      )}
    </div>
  );
}
