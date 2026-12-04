"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User as UserIcon,
  Mail,
  Phone,
  Shield,
  MapPin,
  Package,
  Heart,
  Edit2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function AccountPage() {
  const router = useRouter();
  const { user, refreshUser, loading } = useAuth();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Profile updated successfully");
        setIsEditing(false);
        await refreshUser();
      } else {
        toast.error(data.error || "Failed to update profile");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-16 text-center text-sm text-gray-500">Loading your account...</div>;
  }

  if (!user) {
    router.push("/login?redirect=/account");
    return null;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
        <div className="flex items-center gap-4">
          <img
            src={user.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"}
            alt={user.name}
            className="w-16 h-16 rounded-full object-cover border-2 border-indigo-600 shadow-md"
          />
          <div>
            <h1 className="text-2xl font-black text-gray-950">{user.name}</h1>
            <p className="text-xs text-gray-500 flex items-center gap-2 mt-0.5">
              <span>{user.email}</span>
              <span className="text-[10px] bg-indigo-100 text-indigo-700 font-bold px-2 py-0.2 rounded-full uppercase">
                {user.role}
              </span>
            </p>
          </div>
        </div>

        {/* Quick stat chips */}
        <div className="flex items-center gap-3">
          <Link
            href="/orders"
            className="px-4 py-2 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-700 hover:border-indigo-600 flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Package className="w-4 h-4 text-indigo-600" />
            <span>Orders ({user.ordersCount || 0})</span>
          </Link>
          <Link
            href="/wishlist"
            className="px-4 py-2 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-700 hover:border-rose-600 flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Heart className="w-4 h-4 text-rose-500" />
            <span>Wishlist ({user.wishlistCount || 0})</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile Card */}
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-indigo-600" />
              Personal Information
            </h3>
            <button
              onClick={() => {
                // Start each edit from the saved profile
                if (!isEditing && user) {
                  setName(user.name);
                  setPhone(user.phone || "");
                }
                setIsEditing(!isEditing);
              }}
              className="text-xs text-indigo-600 hover:underline font-semibold flex items-center gap-1"
            >
              <Edit2 className="w-3.5 h-3.5" />
              {isEditing ? "Cancel" : "Edit"}
            </button>
          </div>

          {isEditing ? (
            <form onSubmit={handleUpdateProfile} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-gray-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-gray-700 block mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl transition-colors"
              >
                {saving ? "Saving Changes..." : "Save Profile"}
              </button>
            </form>
          ) : (
            <div className="space-y-3.5 text-xs text-gray-700">
              <div className="flex items-center gap-3">
                <UserIcon className="w-4 h-4 text-gray-400" />
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase">Name</span>
                  <span className="font-semibold text-gray-900">{user.name}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-gray-400" />
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase">Email</span>
                  <span className="font-semibold text-gray-900">{user.email}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-gray-400" />
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase">Phone</span>
                  <span className="font-semibold text-gray-900">{user.phone || "Not configured"}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4 text-gray-400" />
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase">Account Role</span>
                  <span className="font-semibold text-gray-900">{user.role}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Saved Addresses Card */}
        <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-indigo-600" />
              Saved Delivery Addresses
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            {user.addresses && user.addresses.length > 0 ? (
              user.addresses.map((addr) => (
                <div key={addr.id} className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">{addr.fullName}</span>
                    {addr.isDefault && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.2 rounded-full">
                        Default Delivery
                      </span>
                    )}
                  </div>
                  <p className="text-gray-600 leading-relaxed">{addr.addressLine1}</p>
                  {addr.addressLine2 && <p className="text-gray-500">{addr.addressLine2}</p>}
                  <p className="text-gray-600">{addr.city}, {addr.state} - {addr.postalCode}</p>
                  <p className="text-gray-500 font-mono text-[11px]">Phone: {addr.phone}</p>
                </div>
              ))
            ) : (
              <p className="text-xs text-gray-500">No saved addresses yet. Addresses are saved during checkout.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
