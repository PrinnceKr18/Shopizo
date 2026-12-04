"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  ShieldCheck,
  Truck,
  RotateCcw,
  Headphones,
  Mail,
  Send,
  Heart,
} from "lucide-react";
import { toast } from "sonner";

export default function Footer() {
  const [email, setEmail] = useState("");

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    toast.success("Thank you for subscribing! Your 10% welcome coupon is SHOPIZO10.");
    setEmail("");
  };

  return (
    <footer className="bg-gray-950 text-gray-300 border-t border-gray-900 mt-auto">
      {/* Trust Badges Strip */}
      <div className="border-b border-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-950/60 border border-indigo-800/40 flex items-center justify-center text-indigo-400 shrink-0">
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">Free Express Shipping</h4>
                <p className="text-xs text-gray-400">On all prepaid & COD orders over ₹999</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-950/60 border border-emerald-800/40 flex items-center justify-center text-emerald-400 shrink-0">
                <RotateCcw className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">7-Day Easy Returns</h4>
                <p className="text-xs text-gray-400">No questions asked return pickup</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-950/60 border border-amber-800/40 flex items-center justify-center text-amber-400 shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">100% Genuine Brands</h4>
                <p className="text-xs text-gray-400">Directly sourced verified authenticity</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-purple-950/60 border border-purple-800/40 flex items-center justify-center text-purple-400 shrink-0">
                <Headphones className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">24/7 AI Concierge</h4>
                <p className="text-xs text-gray-400">Instant answers & order management</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          
          {/* Brand info */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 via-indigo-600 to-amber-500 flex items-center justify-center text-white font-bold">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <span className="text-2xl font-black text-white tracking-tight">Shopizo</span>
            </Link>
            <p className="text-sm text-gray-400 max-w-sm leading-relaxed">
              Discover More. Shop Smarter. Shopizo blends premier catalog curation, rapid door-to-door delivery, and 24/7 intelligent AI customer support for a seamless shopping experience.
            </p>

            {/* Newsletter Subscription */}
            <form onSubmit={handleSubscribe} className="pt-2 max-w-sm">
              <label htmlFor="newsletter-email" className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                Subscribe for Exclusive Deals & 10% Off
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id="newsletter-email"
                    type="email"
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-900 border border-gray-800 rounded-xl text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-indigo-500"
                  />
                  <Mail className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Join
                </button>
              </div>
            </form>
          </div>

          {/* Categories */}
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Categories</h5>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/products?category=electronics" className="hover:text-white transition-colors">Electronics & Audio</Link></li>
              <li><Link href="/products?category=fashion" className="hover:text-white transition-colors">Men & Women Fashion</Link></li>
              <li><Link href="/products?category=footwear" className="hover:text-white transition-colors">Footwear & Sneakers</Link></li>
              <li><Link href="/products?category=home-kitchen" className="hover:text-white transition-colors">Home & Kitchen</Link></li>
              <li><Link href="/products?category=beauty" className="hover:text-white transition-colors">Beauty & Skincare</Link></li>
              <li><Link href="/products?category=accessories" className="hover:text-white transition-colors">Accessories & Bags</Link></li>
              <li><Link href="/products?category=books" className="hover:text-white transition-colors">Books & Journals</Link></li>
            </ul>
          </div>

          {/* Customer Service & Policies */}
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Customer Care</h5>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/orders" className="hover:text-white transition-colors">Track Order Status</Link></li>
              <li><Link href="/account" className="hover:text-white transition-colors">Saved Addresses</Link></li>
              <li><Link href="/wishlist" className="hover:text-white transition-colors">My Wishlist</Link></li>
              <li><span className="text-gray-400">Shipping Policy (2-4 Days)</span></li>
              <li><span className="text-gray-400">7-Day Return Policy</span></li>
              <li><span className="text-gray-400">Payment Modes & Security</span></li>
              <li><span className="text-gray-400">Warranty Registration</span></li>
            </ul>
          </div>

          {/* Support Desk */}
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Help & Support</h5>
            <div className="space-y-3 text-xs text-gray-400">
              <p>
                <strong className="text-white block mb-0.5">Shopizo Assistant</strong>
                Available 24/7 via the floating chat widget on the bottom right.
              </p>
              <p>
                <strong className="text-white block mb-0.5">Human Support Lead</strong>
                Mon–Sat: 9:00 AM – 9:00 PM IST
              </p>
              <p>
                <strong className="text-white block mb-0.5">Email Helpline</strong>
                support@shopizo.com
              </p>
              <div className="pt-2">
                <span className="inline-block text-[11px] font-semibold text-emerald-400 bg-emerald-950/70 border border-emerald-800/40 px-2.5 py-1 rounded-full">
                  ● Systems & Warehouses Operational
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="border-t border-gray-900 mt-12 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-4">
          <p>© 2025 Shopizo Inc. All rights reserved. “Discover More. Shop Smarter.”</p>
          <div className="flex items-center gap-1 text-gray-400">
            <span>Engineered with modern architecture</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            <span>for frictionless commerce</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
