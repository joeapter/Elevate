import { supabaseServer } from "@/lib/supabase-server";
import Link from "next/link";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  // ✅ unwrap params (required in Next.js 16)
  const { category } = await params;

  const supabase = await supabaseServer();

  // ✅ Convert slug → readable display
  // "candle-holders" → "Candle Holders"
  const categoryName = category
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  // ✅ Fetch items by formatted category name
  const { data: items } = await supabase
    .from("items")
    .select("*")
    .eq("category", categoryName)
    .order("name");

  if (!items || items.length === 0) {
    return (
      <div className="p-6 text-center">
        <h1 className="text-3xl font-serif mb-4">{categoryName}</h1>
        <p className="text-gray-500 italic">
          No items available in this category yet.
        </p>
        <div className="mt-4">
          <Link href="/rentals" className="underline text-[var(--ee-accent)]">
            Back to Rentals
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-10 max-w-6xl mx-auto">
      <h1 className="text-3xl font-serif mb-6">{categoryName}</h1>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/rentals/item/${item.slug || item.id}`}
            className="border border-[var(--ee-border)] rounded-lg overflow-hidden hover:shadow-md transition"
          >
            <img
              src={item.image_url || "/placeholder.jpg"}
              className="h-40 w-full object-cover bg-white"
              alt={item.name}
            />
            <div className="p-3">
              <div className="font-medium">{item.name}</div>
              <div className="text-sm text-gray-600">Qty: {item.quantity}</div>
              <div className="text-sm text-[var(--ee-accent)]">
                ₪{item.price}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
