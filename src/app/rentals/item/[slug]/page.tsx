import { supabaseServer } from "@/lib/supabase-server";

export default async function ItemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await supabaseServer();

  let { data: item } = await supabase
    .from("items")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!item) {
    const fallback = await supabase
      .from("items")
      .select("*")
      .eq("id", slug)
      .single();
    item = fallback.data;
  }

  if (!item) {
    return <div className="p-10 text-center text-xl">Item not found.</div>;
  }

  // ✅ basic add-to-cart, no dates yet
  async function addToCart() {
    "use server";

    const supabase = await supabaseServer();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) return;

    await supabase.from("rental_cart").insert({
      user_id: session.user.id,
      item_id: item.id,
      qty: 1, // default
      total_price: item.price, // temporary, final calculated later
      event_start: null,
      event_end: null,
    });
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 space-y-12">
      <h1 className="text-4xl font-serif text-center">{item.name}</h1>

      <div className="grid md:grid-cols-2 gap-10 items-start">
        <div
          className="rounded-2xl shadow-sm flex items-center justify-center aspect-square mx-auto w-full max-w-[460px]"
          style={{ backgroundColor: "var(--ivory)", border: "1px solid rgba(0,0,0,0.05)" }}
        >
          <img
            src={item.image_url || "/placeholder.jpg"}
            alt={item.name}
            className="object-contain h-full w-full mix-blend-multiply"
          />
        </div>

        <div className="space-y-6">
          <p className="text-[1.1rem] text-gray-700 leading-relaxed">
            {item.description || "Beautiful rental item available for any event."}
          </p>

          <form action={addToCart}>
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-charcoal text-white hover:bg-black transition w-full"
            >
              Add to Cart
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}
