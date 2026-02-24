import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-cream bg-ivory">
      <div className="max-w-6xl mx-auto px-6 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <div className="font-semibold tracking-wide">Elevate Events</div>
          <p className="mt-2 text-sm text-charcoal/80">
            Bespoke events & luxury rentals. Beit Shemesh • Jerusalem • Beyond.
          </p>
        </div>

        <div>
          <div className="font-semibold">Contact</div>
          <p className="mt-2 text-sm text-charcoal/80">
            Beit Shemesh, Israel<br />
            <a href="mailto:mayacapter@gmail.com" className="link-underline">mayacapter@gmail.com</a>
          </p>
        </div>

        <div>
          <div className="font-semibold">Quick Links</div>
          <div className="mt-2 grid gap-2 text-sm">
            <Link className="link-underline" href="/rentals">Rentals</Link>
            <Link className="link-underline" href="/events">Events</Link>
            <Link className="link-underline" href="/about">About</Link>
            <Link className="link-underline" href="/contact">Contact</Link>
          </div>
        </div>
      </div>

      <div className="border-t border-cream py-4 text-center text-xs text-charcoal/60">
        © {new Date().getFullYear()} Elevate Events. All rights reserved.
      </div>
    </footer>
  );
}
