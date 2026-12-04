import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ShopizoAssistant from "@/components/support/ShopizoAssistant";
import { Toaster } from "sonner";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Shopizo — Modern E-Commerce Platform | Discover More. Shop Smarter.",
  description:
    "Shopizo is your premier e-commerce destination with top-rated electronics, fashion, footwear, cookware, beauty, and 24/7 AI-powered customer concierge assistance.",
  keywords: [
    "e-commerce",
    "online shopping",
    "Shopizo",
    "electronics",
    "headphones",
    "fashion",
    "smartwatch",
    "AI customer support",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col font-sans bg-gray-50/50 text-gray-900 antialiased selection:bg-indigo-600 selection:text-white">
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <AnnouncementBar />
              <Navbar />
              <main className="flex-1 flex flex-col">{children}</main>
              <Footer />
              <ShopizoAssistant />
              <Toaster position="top-right" richColors closeButton />
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
