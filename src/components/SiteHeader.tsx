"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { ShoppingCart } from "lucide-react";

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, loginWithGoogle, logout } = useAuth();
  const { cart } = useCart();

  const cartCount = cart?.reduce((n, item) => n + (item.qty || 0), 0) ?? 0;

  const nav = [
    { href: "/", label: "Home" },
    { href: "/events", label: "Events" },
    { href: "/rentals", label: "Rentals" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <header className="w-full bg-ivory border-b border-cream text-charcoal">
      <div className="flex flex-col items-center py-1">
        <img
          src="/logo.png"
          alt="Elevate Events Logo"
          className="h-40 w-auto object-contain"
        />
      </div>

      <nav className="border-t border-cream">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between py-4">
          {/* Desktop Nav */}
          <div className="hidden md:flex gap-8">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="nav-link">
                {n.label}
              </Link>
            ))}
          </div>

          {/* Actions: Login / Logout + Cart */}
          <div className="flex items-center gap-6">
            {user ? (
              <>
                <button onClick={logout} className="text-sm underline">
                  Logout
                </button>
                <Link href="/rentals/cart" className="relative">
                  <ShoppingCart className="h-6 w-6" />
                  {cartCount > 0 && (
                    <span className="absolute -top-2 -right-2 text-xs bg-charcoal text-white rounded-full w-5 h-5 flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </Link>
              </>
            ) : (
              <button onClick={loginWithGoogle} className="text-sm underline">
                Login
              </button>
            )}

            {/* Mobile toggle */}
            <button
              onClick={() => setOpen(!open)}
              className="md:hidden text-sm underline"
            >
              MENU
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {open && (
          <div className="md:hidden border-t border-cream px-6 py-4 bg-ivory grid gap-4 text-center">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className="nav-link text-base py-1"
              >
                {n.label}
              </Link>
            ))}
          </div>
        )}
      </nav>
    </header>
  );
}
