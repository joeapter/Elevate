import Link from "next/link";


const categories = [
    { slug: "vases", name: "Vases" },
    { slug: "candle-holders", name: "Candle Holders" },
    { slug: "chargers", name: "Placemats & Chargers" },
    { slug: "trays", name: "Serving Trays" },
    { slug: "linens", name: "Linens" },
    { slug: "props", name: "Props & Display" },
    { slug: "lighting", name: "Lighting & Lamps" },
    { slug: "av", name: "Projector & Sound" },
    { slug: "packages", name: "Styled Event Packages" },                
  ];
  

export default function Rentals() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="text-4xl font-serif mb-10">Rental Catalog</h1>

      <div className="grid gap-8 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={`/rentals/${c.slug}`}
            className="block group"
          >
            <div className="h-48 bg-cream rounded-2xl shadow group-hover:shadow-md transition" />
            <div className="mt-3 text-center text-charcoal font-medium">
              {c.name}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
