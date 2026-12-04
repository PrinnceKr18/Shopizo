"use client";

import React, { useState } from "react";
import { Sparkles, X, Truck, ShieldCheck } from "lucide-react";

export default function AnnouncementBar() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-indigo-700 text-white text-xs sm:text-sm py-2 px-4 shadow-inner">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap mx-auto">
          <span className="flex items-center gap-1.5 font-semibold bg-white/20 px-2.5 py-0.5 rounded-full text-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-200 animate-pulse" />
            Limited Deal
          </span>
          <span className="font-medium text-white/95">
            Get 20% OFF with code <strong className="font-bold underline tracking-wide">SUPERDEAL20</strong>
          </span>
          <span className="hidden md:inline text-white/70">•</span>
          <span className="hidden md:flex items-center gap-1.5 text-white/90">
            <Truck className="w-3.5 h-3.5" />
            Free Express Delivery on orders above ₹999
          </span>
          <span className="hidden lg:inline text-white/70">•</span>
          <span className="hidden lg:flex items-center gap-1.5 text-white/90">
            <ShieldCheck className="w-3.5 h-3.5" />
            7-Day Hassle-Free Returns
          </span>
        </div>

        <button
          onClick={() => setVisible(false)}
          className="text-white/80 hover:text-white transition-colors p-1"
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
