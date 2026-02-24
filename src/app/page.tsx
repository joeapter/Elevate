import Hero from "@/components/Hero";
import Link from "next/link";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <Hero
        eyebrow=""
        title={
          <>
            Bespoke Events &<br className="hidden sm:block" /> Luxury Rentals
          </>
        }
        subtitle="Blush, cream and candlelit details—planned, styled and delivered. Serving Jerusalem, Beit Shemesh, & beyond."
        primaryCta={{ href: "/rentals", label: "Explore Rentals" }}
        secondaryCta={{ href: "/events", label: "Plan an Event" }}
      />

      {/* BRAND STATEMENT / ABOUT */}
      <section className="max-w-4xl mx-auto text-center px-6 py-16">
        <h2 className="text-3xl md:text-4xl font-light tracking-tight mb-8">
          We create meaningful family celebrations.
        </h2>

        <p className="text-lg leading-relaxed text-charcoal/90">
          From Bar/Bat Mitzvahs to weddings, aufrufs, and milestone events, we plan and manage everything start to finish so you can be present and enjoy.
        </p>

        <p className="mt-5 text-lg leading-relaxed text-charcoal/90">
          We focus on flow, comfort, and the small details that make a celebration feel natural. Good timing, great music, beautiful food, and a room that feels like your family’s style.
        </p>

        <p className="mt-5 text-lg leading-relaxed text-charcoal/90">
          Every event is customized. Elegant or relaxed, classic or modern—we shape the atmosphere around the people at the center of it.
        </p>

        <p className="mt-5 text-lg leading-relaxed text-charcoal/90">
          We work with trusted caterers, musicians, décor and production teams, and we always keep the priority clear:
        </p>

        <p className="mt-3 text-xl font-medium text-charcoal">
          The people you love, celebrating something real.
        </p>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-6 py-20 text-center">
        <h3 className="text-2xl md:text-3xl font-serif">
          Let’s design something unforgettable.
        </h3>
        <p className="mt-3 text-charcoal/80">
          Tell us your date and style—our team will propose a cohesive look with a ready-to-book rental plan.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link href="/events" className="btn-primary">Start Event Plan</Link>
          <Link href="/rentals" className="btn-outline">Browse Rentals</Link>
        </div>
      </section>

      {/* Services trio */}
      <section className="max-w-6xl mx-auto px-6 py-16 grid gap-6 md:grid-cols-3">
        {[
          { title: "Full Event Styling", body: "Concept to cleanup—signature looks, florals, linens and lighting." },
          { title: "Luxury Rentals", body: "Curated catalog of vases, chargers, props, linens and A/V." },
          { title: "Delivery & Setup", body: "Tiered zones from Beit Shemesh. We place, style and collect." },
        ].map((c) => (
          <div key={c.title} className="card-soft">
            <h3 className="text-xl font-semibold">{c.title}</h3>
            <p className="mt-2 text-charcoal/80">{c.body}</p>
          </div>
        ))}
      </section>

      {/* Rentals preview */}
      <section className="max-w-6xl mx-auto px-6 py-6">
        <div className="flex items-end justify-between mb-6">
          <h2 className="section-title">Featured Rentals</h2>
          <Link href="/rentals" className="link-underline">View all rentals →</Link>
        </div>

        <div className="grid gap-6 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {[1,2,3,4].map((i) => (
            <div key={i} className="group">
              <div className="h-48 rounded-2xl bg-cream shadow-inner group-hover:shadow transition" />
              <div className="mt-3 text-sm">Beautiful Placeholder {i}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Gallery strip */}
      <section className="mt-6">
        <div className="gallery-strip">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="gallery-tile" />
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-6 py-20 text-center">
        <h3 className="text-2xl md:text-3xl font-serif">
          Let’s design something unforgettable.
        </h3>
        <p className="mt-3 text-charcoal/80">
          Tell us your date and style—our team will propose a cohesive look with a ready-to-book rental plan.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link href="/events" className="btn-primary">Start Event Plan</Link>
          <Link href="/rentals" className="btn-outline">Browse Rentals</Link>
        </div>
      </section>
    </div>
  );
}
