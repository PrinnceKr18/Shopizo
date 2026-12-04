"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "./AuthContext";

export interface CartItem {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  variantName: string | null;
  productSlug: string;
  unitPrice: number;
  quantity: number;
  itemSubtotal: number;
  imageUrl: string;
  availableStock: number;
  inStock: boolean;
}

export interface AppliedCoupon {
  id: string;
  code: string;
  description: string;
  discountType: string;
  discountValue: number;
  discountAmount: number;
}

interface CartContextType {
  items: CartItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  itemCount: number;
  loading: boolean;
  coupon: AppliedCoupon | null;
  addToCart: (productId: string, variantId?: string | null, quantity?: number) => Promise<boolean>;
  updateQuantity: (cartItemId: string, qty: number) => Promise<boolean>;
  removeFromCart: (cartItemId: string) => Promise<boolean>;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => void;
  clearCart: () => void;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartSnapshot {
  items: CartItem[];
  subtotal: number;
  shipping: number;
}

const EMPTY_CART: CartSnapshot = { items: [], subtotal: 0, shipping: 0 };

/** The signed-in user's server cart, or null if it couldn't be loaded. */
async function fetchCart(): Promise<CartSnapshot | null> {
  try {
    const res = await fetch("/api/cart");
    if (!res.ok) return null;
    const data = await res.json();
    return { items: data.items || [], subtotal: data.subtotal || 0, shipping: data.shipping || 0 };
  } catch (err) {
    console.error("Cart refresh error:", err);
    return null;
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [shipping, setShipping] = useState(0);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [loading, setLoading] = useState(false);

  const applyCart = (cart: CartSnapshot) => {
    setItems(cart.items);
    setSubtotal(cart.subtotal);
    setShipping(cart.shipping);
  };

  const refreshCart = async () => {
    if (!user) {
      applyCart(EMPTY_CART); // guests have no server cart
      return;
    }
    setLoading(true);
    const cart = await fetchCart();
    if (cart) applyCart(cart);
    setLoading(false);
  };

  // Load the cart on sign-in; empty it on sign-out.
  useEffect(() => {
    let active = true;
    const load = user ? fetchCart() : Promise.resolve(EMPTY_CART);
    load.then((cart) => {
      if (!active || !cart) return;
      setItems(cart.items);
      setSubtotal(cart.subtotal);
      setShipping(cart.shipping);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const addToCart = async (
    productId: string,
    variantId?: string | null,
    quantity: number = 1
  ): Promise<boolean> => {
    if (!user) {
      toast.info("Please log in to add items to your cart.");
      return false;
    }

    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, variantId, quantity }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Could not add item to cart");
        return false;
      }

      toast.success("Item added to cart!");
      await refreshCart();
      return true;
    } catch {
      toast.error("Failed to add to cart");
      return false;
    }
  };

  const updateQuantity = async (cartItemId: string, qty: number): Promise<boolean> => {
    try {
      const res = await fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartItemId, quantity: qty }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Could not update quantity");
        return false;
      }

      await refreshCart();
      return true;
    } catch {
      toast.error("Failed to update cart");
      return false;
    }
  };

  const removeFromCart = async (cartItemId: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/cart?id=${cartItemId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Item removed from cart");
        await refreshCart();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const applyCoupon = async (code: string): Promise<boolean> => {
    if (!code.trim()) return false;
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Invalid coupon");
        return false;
      }

      setCoupon(data.coupon);
      toast.success(`Coupon applied: Saved ₹${(data.coupon.discountAmount / 100).toLocaleString("en-IN")}`);
      return true;
    } catch {
      toast.error("Could not validate coupon");
      return false;
    }
  };

  const removeCoupon = () => {
    setCoupon(null);
    toast.info("Coupon removed");
  };

  const clearCart = () => {
    setItems([]);
    setSubtotal(0);
    setShipping(0);
    setCoupon(null);
  };

  const discountAmount = coupon ? coupon.discountAmount : 0;
  const grandTotal = Math.max(0, subtotal + shipping - discountAmount);
  const itemCount = items.reduce((acc, it) => acc + it.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        subtotal,
        shipping,
        discount: discountAmount,
        total: grandTotal,
        itemCount,
        loading,
        coupon,
        addToCart,
        updateQuantity,
        removeFromCart,
        applyCoupon,
        removeCoupon,
        clearCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
