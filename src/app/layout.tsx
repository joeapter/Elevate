import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";


import { CurrencyProvider } from "@/context/CurrencyContext";
import { SupabaseProvider } from "@/app/supabase-provider";
import { AuthProvider } from "@/context/AuthContext"; // ✅ ADD THIS
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { CartProvider } from "@/context/CartContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Elevate Events & Rentals",
  description: "Event Design + Luxury Rentals — Beit Shemesh, Jerusalem & Beyond",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-ivory text-charcoal`}>
        <SupabaseProvider>
          <AuthProvider> {/* ✅ Wrap everything in AuthProvider */}
            <CurrencyProvider>
             <CartProvider>
              <SiteHeader />
              <main>{children}</main>
              <SiteFooter />
             </CartProvider>            
            </CurrencyProvider>
          </AuthProvider>
        </SupabaseProvider>
      </body>
    </html>
  );
}
