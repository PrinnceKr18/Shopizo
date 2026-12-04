"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "./AuthContext";
import type { ApiWishlistItem } from "@/types/api";

interface WishlistContextType {
  wishlistIds: Set<string>;
  toggleWishlist: (productId: string) => Promise<boolean>;
  isSaved: (productId: string) => boolean;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

/** IDs of the products the signed-in user saved, or null if they couldn't be loaded. */
async function fetchWishlistIds(): Promise<Set<string> | null> {
  try {
    const res = await fetch("/api/wishlist");
    if (!res.ok) return null;
    const data: { wishlist?: ApiWishlistItem[] } = await res.json();
    return new Set((data.wishlist || []).map((w) => w.productId));
  } catch (err) {
    console.error("Wishlist fetch error:", err);
    return null;
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  const refreshWishlist = async () => {
    if (!user) {
      setWishlistIds(new Set());
      return;
    }

    const ids = await fetchWishlistIds();
    if (ids) setWishlistIds(ids);
  };

  // Load saved items on sign-in; clear them on sign-out.
  useEffect(() => {
    let active = true;
    const load = user ? fetchWishlistIds() : Promise.resolve(new Set<string>());
    load.then((ids) => {
      if (active && ids) setWishlistIds(ids);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const toggleWishlist = async (productId: string): Promise<boolean> => {
    if (!user) {
      toast.info("Please log in to save items to your wishlist.");
      return false;
    }

    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();

      if (res.ok) {
        setWishlistIds((prev) => {
          const next = new Set(prev);
          if (data.saved) {
            next.add(productId);
            toast.success("Saved to your Wishlist ❤️");
          } else {
            next.delete(productId);
            toast.info("Removed from your Wishlist");
          }
          return next;
        });
        return data.saved;
      }
      return false;
    } catch {
      toast.error("Failed to update wishlist");
      return false;
    }
  };

  const isSaved = (productId: string) => wishlistIds.has(productId);

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds,
        toggleWishlist,
        isSaved,
        refreshWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return context;
}
