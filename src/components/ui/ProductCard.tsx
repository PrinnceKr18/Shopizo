"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Star, Heart, ShoppingBag, Check } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";

export interface ProductCardProps {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    compareAtPrice?: number | null;
    discountPercent?: number | null;
    brand: string;
    category?: { name: string; slug: string } | null;
    rating: number;
    reviewCount: number;
    stock: number;
    images: string[];
    isDeal?: boolean;
    isTrending?: boolean;
    variants?: { id: string }[];
  };
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const { isSaved, toggleWishlist } = useWishlist();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const saved = isSaved(product.id);
  const mainImage =
    product.images && product.images.length > 0
      ? product.images[0]
      : "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80";

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock <= 0) return;

    setAdding(true);
    const defaultVariantId = product.variants && product.variants.length > 0 ? product.variants[0].id : null;
    const ok = await addToCart(product.id, defaultVariantId, 1);
    setAdding(false);

    if (ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 2000);
    }
  };

  const handleWishlistToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWishlist(product.id);
  };

  return (
    <div className="group relative bg-white rounded-2xl border border-gray-100/80 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden hover:-translate-y-1">
      {/* Image Container with Badges */}
      <div className="relative aspect-square w-full overflow-hidden bg-gray-50">
        <Link href={`/products/${product.slug}`} className="block w-full h-full">
          <img
            src={mainImage}
            alt={product.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          />
        </Link>

        {/* Wishlist Button */}
        <button
          onClick={handleWishlistToggle}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/90 backdrop-blur-xs text-gray-600 hover:text-rose-600 shadow-xs transition-colors z-10"
          title={saved ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart
            className={`w-4 h-4 transition-transform active:scale-125 ${
              saved ? "fill-rose-500 text-rose-500" : ""
            }`}
          />
        </button>

        {/* Promo badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {product.discountPercent && product.discountPercent > 0 && (
            <span className="bg-rose-500 text-white text-[11px] font-bold px-2 py-0.5 rounded-md shadow-xs">
              {product.discountPercent}% OFF
            </span>
          )}
          {product.isDeal && (
            <span className="bg-amber-500 text-white text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md shadow-xs">
              🔥 Deal
            </span>
          )}
        </div>

        {/* Out of Stock Overlay */}
        {product.stock <= 0 && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] flex items-center justify-center">
            <span className="bg-gray-900 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              Out of Stock
            </span>
          </div>
        )}
      </div>

      {/* Product Content */}
      <div className="p-4 sm:p-5 flex flex-col flex-1">
        <div className="flex items-center justify-between text-xs text-gray-400 mb-1.5">
          <span className="font-medium uppercase tracking-wider text-[11px] text-indigo-600">
            {product.category?.name || product.brand}
          </span>
          <div className="flex items-center gap-1 text-amber-500 font-semibold text-xs">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>{product.rating.toFixed(1)}</span>
            <span className="text-gray-400 font-normal">({product.reviewCount})</span>
          </div>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="text-sm font-semibold text-gray-900 hover:text-indigo-600 transition-colors line-clamp-2 leading-snug mb-3"
          title={product.name}
        >
          {product.name}
        </Link>

        {/* Price & Add to Cart button */}
        <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-black text-gray-950">
                {formatPrice(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-xs text-gray-400 line-through">
                  {formatPrice(product.compareAtPrice)}
                </span>
              )}
            </div>
            {product.stock > 0 && product.stock <= 5 && (
              <p className="text-[10px] text-amber-600 font-semibold mt-0.5">
                Only {product.stock} left in stock
              </p>
            )}
          </div>

          <button
            onClick={handleQuickAdd}
            disabled={product.stock <= 0 || adding}
            className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center shrink-0 shadow-xs ${
              justAdded
                ? "bg-emerald-600 text-white"
                : "bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white"
            } disabled:opacity-50 disabled:cursor-not-allowed`}
            title={justAdded ? "Added to cart" : "Quick Add"}
          >
            {justAdded ? (
              <Check className="w-4 h-4 animate-scale-in" />
            ) : (
              <ShoppingBag className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
