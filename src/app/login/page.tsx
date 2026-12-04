"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShoppingBag, Lock, Mail } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirect") || "/";
  // Only allow same-site paths; blocks open redirects like ?redirect=https://evil.site
  const redirect = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") && !rawRedirect.startsWith("/\\") ? rawRedirect : "/";

  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    const success = await login(email, password);
    setLoading(false);

    if (success) {
      router.push(redirect);
    }
  };

  const handleQuickFill = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 w-full space-y-6">
      <div className="text-center space-y-2">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-amber-500 flex items-center justify-center text-white shadow-md">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <span className="text-2xl font-black text-gray-900">Shopizo</span>
        </Link>
        <h1 className="text-xl font-bold text-gray-900">Welcome Back</h1>
        <p className="text-xs text-gray-500">Sign in to manage your orders, cart, and wishlist</p>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 p-8 shadow-sm space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-gray-700 block">Email Address</label>
            <div className="relative">
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-gray-700 block">Password</label>
              <span className="text-[11px] text-indigo-600 hover:underline cursor-pointer">
                Forgot password?
              </span>
            </div>
            <div className="relative">
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold py-3 rounded-xl uppercase tracking-wider text-xs transition-all shadow-md shadow-indigo-600/20 disabled:opacity-50"
          >
            {loading ? "Signing In..." : "Sign In to Shopizo"}
          </button>
        </form>

        {/* Quick Demo Access Buttons */}
        <div className="border-t border-gray-100 pt-4 space-y-2">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider text-center">
            ⚡ Quick Demo Logins
          </p>
          <div className="grid grid-cols-1 gap-1.5 text-xs">
            <button
              onClick={() => handleQuickFill("rahul.sharma@example.com", "password123")}
              type="button"
              className="w-full py-1.5 px-3 rounded-lg bg-gray-50 hover:bg-indigo-50 text-gray-700 hover:text-indigo-700 font-medium text-left flex items-center justify-between border border-gray-100 transition-colors"
            >
              <span>Demo Customer (Rahul)</span>
              <span className="text-[10px] text-gray-400">password123</span>
            </button>
            <button
              onClick={() => handleQuickFill("support@shopizo.com", "staff123")}
              type="button"
              className="w-full py-1.5 px-3 rounded-lg bg-gray-50 hover:bg-indigo-50 text-gray-700 hover:text-indigo-700 font-medium text-left flex items-center justify-between border border-gray-100 transition-colors"
            >
              <span>Support Lead (Aanya - Staff)</span>
              <span className="text-[10px] text-gray-400">staff123</span>
            </button>
            <button
              onClick={() => handleQuickFill("admin@shopizo.com", "admin123")}
              type="button"
              className="w-full py-1.5 px-3 rounded-lg bg-gray-50 hover:bg-amber-50 text-gray-700 hover:text-amber-800 font-medium text-left flex items-center justify-between border border-gray-100 transition-colors"
            >
              <span>Administrator (Full Access)</span>
              <span className="text-[10px] text-gray-400">admin123</span>
            </button>
          </div>
        </div>

        <div className="text-center text-xs text-gray-500 pt-2 border-t border-gray-100">
          New to Shopizo?{" "}
          <Link href={`/register?redirect=${redirect}`} className="font-bold text-indigo-600 hover:underline">
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-gray-500">Loading sign-in...</div>}>
      <LoginContent />
    </Suspense>
  );
}
