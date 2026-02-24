"use client";

import Link from "next/link";

export default function Hero({
  eyebrow,
  title,
  subtitle,
  primaryCta,
  secondaryCta,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
}) {
  return (
    <section className="relative h-[80vh] min-h-[550px] flex items-center justify-center overflow-hidden">

      {/* Background Image */}
      <img
        src="/hero.jpg"
        alt="Elevate Events Hero"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Soft luxury overlay */}
      <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px]" />

      {/* Content */}
      <div className="relative text-center px-6">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="hero-title">{title}</h1>
        {subtitle && <p className="hero-sub">{subtitle}</p>}

        <div className="mt-8 flex items-center justify-center gap-3">
          {primaryCta && (
            <Link href={primaryCta.href} className="btn-primary">
              {primaryCta.label}
            </Link>
          )}
          {secondaryCta && (
            <Link href={secondaryCta.href} className="btn-outline">
              {secondaryCta.label}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
