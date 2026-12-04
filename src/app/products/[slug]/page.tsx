"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  Heart,
  ShoppingCart,
  Truck,
  RotateCcw,
  ShieldCheck,
  Check,
  Minus,
  Plus,
  Share2,
  ChevronRight,
  Zap,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { formatPrice, formatDate } from "@/lib/utils";
import ProductCard from "@/components/ui/ProductCard";
import type { ApiProductDetail, ApiRelatedProduct, ApiVariant } from "@/types/api";
import { toast } from "sonner";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { addToCart } = useCart();
  const { isSaved, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState<ApiProductDetail | null>(null);
  const [related, setRelated] = useState<ApiRelatedProduct[]>([]);
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [selectedVariant, setSelectedVariant] = useState<ApiVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);

  useEffect(() => {
    async function loadProduct() {
      try {
        setLoading(true);
        const res = await fetch(`/api/products/${slug}`);
        if (res.ok) {
          const data = await res.json();
          setProduct(data.product);
          setRelated(data.related || []);
          if (data.product.images?.length > 0) {
            setSelectedImage(data.product.images[0]);
          }
          if (data.product.variants?.length > 0) {
            setSelectedVariant(data.product.variants[0]);
          }
        }
      } catch (err) {
        console.error("Error loading product", err);
      } finally {
        setLoading(false);
      }
    }
    loadProduct();
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 animate-pulse space-y-8">
        <div className="h-6 bg-gray-200 rounded w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="aspect-square bg-gray-200 rounded-3xl" />
          <div className="space-y-4">
            <div className="h-8 bg-gray-200 rounded w-3/4" />
            <div className="h-6 bg-gray-200 rounded w-1/3" />
            <div className="h-24 bg-gray-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
        <h2 className="text-2xl font-bold text-gray-900">Product Not Found</h2>
        <p className="text-sm text-gray-500">The product you are looking for is no longer available.</p>
        <Link href="/products" className="inline-block px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const currentPrice = selectedVariant ? selectedVariant.price : product.price;
  const currentStock = selectedVariant ? selectedVariant.stock : product.stock;
  const inStock = currentStock > 0;
  const saved = isSaved(product.id);

  const handleAddToCart = async () => {
    if (!inStock) return;
    setAddingToCart(true);
    await addToCart(product.id, selectedVariant?.id, quantity);
    setAddingToCart(false);
  };

  const handleBuyNow = async () => {
    if (!inStock) return;
    setAddingToCart(true);
    const ok = await addToCart(product.id, selectedVariant?.id, quantity);
    setAddingToCart(false);
    if (ok) {
      router.push("/cart");
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: product.name,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Product link copied to clipboard!");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-16">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-1.5 text-xs text-gray-500">
        <Link href="/" className="hover:text-indigo-600">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
        <Link href="/products" className="hover:text-indigo-600">Catalog</Link>
        <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
        {product.category && (
          <>
            <Link href={`/products?category=${product.category.slug}`} className="hover:text-indigo-600">
              {product.category.name}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
          </>
        )}
        <span className="text-gray-900 font-semibold truncate max-w-xs">{product.name}</span>
      </nav>

      {/* Main Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        
        {/* Left Column: Image Gallery */}
        <div className="lg:col-span-6 space-y-4">
          {/* Main Large Image */}
          <div className="relative aspect-square rounded-3xl overflow-hidden bg-white border border-gray-100 shadow-md">
            <img
              src={selectedImage || product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover object-center"
            />
            {product.discountPercent && (
              <span className="absolute top-4 left-4 bg-rose-500 text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow-sm">
                {product.discountPercent}% OFF
              </span>
            )}
            <button
              onClick={() => toggleWishlist(product.id)}
              className="absolute top-4 right-4 p-3 rounded-full bg-white/90 backdrop-blur-md shadow-md text-gray-700 hover:text-rose-600 transition-colors"
              title="Save to Wishlist"
            >
              <Heart className={`w-5 h-5 ${saved ? "fill-rose-500 text-rose-500" : ""}`} />
            </button>
          </div>

          {/* Thumbnails */}
          {product.images && product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
              {product.images.map((img: string, idx: number) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(img)}
                  className={`w-20 h-20 rounded-2xl overflow-hidden border-2 shrink-0 transition-all ${
                    selectedImage === img
                      ? "border-indigo-600 ring-2 ring-indigo-500/20"
                      : "border-gray-200 hover:border-gray-300 opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Product Info & Purchase Form */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                {product.brand}
              </span>
              <button
                onClick={handleShare}
                className="text-xs text-gray-500 hover:text-indigo-600 flex items-center gap-1 font-medium"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-gray-950 leading-snug">
              {product.name}
            </h1>

            {/* Ratings & SKU */}
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5 bg-amber-50 text-amber-900 px-2.5 py-1 rounded-full font-bold">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{product.rating.toFixed(1)}</span>
                <span className="text-gray-400 font-normal">({product.reviewCount} customer reviews)</span>
              </div>
              <span className="text-gray-300">|</span>
              <span className="text-gray-500 font-mono text-[11px]">SKU: {product.sku}</span>
            </div>
          </div>

          {/* Price Box */}
          <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-1">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-black text-gray-950">
                {formatPrice(currentPrice)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > currentPrice && (
                <>
                  <span className="text-base text-gray-400 line-through">
                    {formatPrice(product.compareAtPrice)}
                  </span>
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                    Save {formatPrice(product.compareAtPrice - currentPrice)}
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-gray-500">Inclusive of all taxes. Free shipping on orders above ₹999.</p>
          </div>

          {/* Description */}
          <p className="text-sm text-gray-700 leading-relaxed">
            {product.description}
          </p>

          {/* Variants Selector */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-gray-100">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-600 block">
                Select Option / Variant: <span className="text-indigo-600">{selectedVariant?.name}</span>
              </label>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVariant(v)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      selectedVariant?.id === v.id
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20"
                        : "border-gray-200 text-gray-700 hover:border-gray-300 bg-white"
                    }`}
                  >
                    {v.name} • {formatPrice(v.price)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Stock & Quantity Stepper */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-gray-700">Availability</span>
              <span
                className={`font-bold flex items-center gap-1 ${
                  inStock ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {inStock ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    In Stock ({currentStock} units available)
                  </>
                ) : (
                  "Out of Stock"
                )}
              </span>
            </div>

            {inStock && (
              <div className="flex items-center gap-4">
                <span className="text-xs font-bold text-gray-700">Quantity</span>
                <div className="inline-flex items-center border border-gray-200 rounded-xl bg-white shadow-xs">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    className="p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-30 rounded-l-xl"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-4 text-xs font-bold text-gray-900">{quantity}</span>
                  <button
                    onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                    disabled={quantity >= currentStock}
                    className="p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-30 rounded-r-xl"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Actions: Add to Cart and Buy Now */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <button
              onClick={handleAddToCart}
              disabled={!inStock || addingToCart}
              className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-indigo-600/20 text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <ShoppingCart className="w-4 h-4" />
              {addingToCart ? "Adding..." : "Add to Cart"}
            </button>

            <button
              onClick={handleBuyNow}
              disabled={!inStock || addingToCart}
              className="w-full bg-slate-950 hover:bg-slate-800 active:scale-95 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <Zap className="w-4 h-4 text-amber-400" />
              Buy Now
            </button>
          </div>

          {/* Trust Guarantees */}
          <div className="grid grid-cols-3 gap-2 py-4 border-t border-gray-100 text-center text-[11px] text-gray-600">
            <div className="flex flex-col items-center gap-1">
              <Truck className="w-5 h-5 text-indigo-600" />
              <span>Fast 2-4 Day Delivery</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <RotateCcw className="w-5 h-5 text-emerald-600" />
              <span>7-Day Return Window</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ShieldCheck className="w-5 h-5 text-amber-600" />
              <span>Official Warranty</span>
            </div>
          </div>
        </div>
      </div>

      {/* Specifications & Verified Reviews Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8 border-t border-gray-200">
        
        {/* Specifications */}
        <div className="lg:col-span-6 space-y-4">
          <h3 className="text-xl font-bold text-gray-900">Technical Specifications</h3>
          {product.specifications && Object.keys(product.specifications).length > 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden divide-y divide-gray-100 shadow-xs">
              {Object.entries(product.specifications).map(([key, val]) => (
                <div key={key} className="grid grid-cols-3 p-3.5 text-xs">
                  <span className="font-semibold text-gray-500">{key}</span>
                  <span className="col-span-2 text-gray-900 font-medium">{String(val)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-500">Standard manufacturer specifications apply.</p>
          )}
        </div>

        {/* Customer Reviews */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-gray-900">Verified Customer Reviews</h3>
            <span className="text-xs font-bold text-amber-500 flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-400" />
              {product.rating.toFixed(1)} / 5.0
            </span>
          </div>

          <div className="space-y-3">
            {product.reviews && product.reviews.length > 0 ? (
              product.reviews.map((rev) => (
                <div key={rev.id} className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                        {rev.user?.name ? rev.user.name[0] : "U"}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-gray-900">{rev.user?.name || "Customer"}</span>
                        {rev.isVerifiedPurchase && (
                          <span className="ml-2 text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded">
                            Verified Buyer
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] text-gray-400">{formatDate(rev.createdAt)}</span>
                  </div>

                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(rev.rating)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                  </div>

                  <h5 className="text-xs font-bold text-gray-900">{rev.title}</h5>
                  <p className="text-xs text-gray-600 leading-relaxed">{rev.comment}</p>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center text-xs text-gray-500">
                Be the first to review this product!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <div className="space-y-6 pt-10 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-2xl font-black text-gray-900">Customers Also Viewed</h3>
            <Link href={`/products?category=${product.category?.slug}`} className="text-xs font-bold text-indigo-600 hover:underline">
              View more in {product.category?.name} →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {related.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
