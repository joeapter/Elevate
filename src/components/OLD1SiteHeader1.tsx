"use client";

import Link from "next/link";
import { useState } from "react";

export default function SiteHeader() {
  const [open, setOpen] = useState(false);

  const nav = [
    { href: "/", label: "Home" },
    { href: "/events", label: "Events" },
    { href: "/rentals", label: "Rentals" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <header className="w-full bg-ivory border-b border-cream text-charcoal">
      {/* TOP CENTER LOGO + TITLES */}
      <div className="flex flex-col items-center py-1">
        <img
          src="/logo.png"
          alt="Elevate Events Logo"
          className="h-40 w-auto object-contain"
        />

      </div>

      {/* NAV BAR */}
      <nav className="border-t border-cream">
        <div className="max-w-6xl mx-auto px-6">
          {/* Desktop Nav */}
          <div className="hidden md:flex justify-center gap-10 py-6">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="nav-link">
                {n.label}
              </Link>
            ))}
          </div>

          {/* Mobile toggle */}
          <button
            onClick={() => setOpen(!open)}
            className="md:hidden py-4 w-full text-center text-sm tracking-wide"
          >
            MENU
          </button>

          {/* Mobile Menu */}
          {open && (
            <div className="md:hidden grid gap-4 pb-6 text-center">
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
        </div>
      </nav>
    </header>
  );
}
