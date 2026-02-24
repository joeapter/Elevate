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
    <header className="sticky top-0 z-40 backdrop-blur bg-ivory/80 border-b border-cream">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
            <img
                src="/logo.png"
                alt="Elevate Events Logo"
                className="h-14 w-auto object-contain"
            />
          <div className="w-8 h-8 rounded-full bg-blush/80 border border-cream" />
          <span className="font-medium tracking-wide">Elevate Events</span>
        </Link>

        <nav className="hidden md:flex gap-6">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="nav-link">
              {n.label}
            </Link>
          ))}
        </nav>

        <button
          onClick={() => setOpen(!open)}
          className="md:hidden p-2 rounded-lg border border-cream"
          aria-label="Toggle Menu"
        >
          <span className="i-bar" />
        </button>
      </div>

      {/* mobile */}
      {open && (
        <div className="md:hidden border-t border-cream px-6 py-4 bg-ivory">
          <div className="grid gap-2">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="py-2 nav-link"
                onClick={() => setOpen(false)}
              >
                {n.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
