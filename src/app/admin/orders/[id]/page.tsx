import { supabaseServer } from "@/lib/supabase-server";
import Link from "next/link";

export default async function OrderDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await supabaseServer();

  // Load order header
  const { data: order } = await supabase
    .from("rental_offline_requests")
    .select("*")
    .eq("id", id)
    .single();

  // Load items attached to this order
  const { data: orderItems } = await supabase
    .from("order_items")
    .select(`
      id,
      qty,
      rental_items:item_id (
        id,
        title,
        price_per_day
      )
    `)
    .eq("order_id", id)
    .order("created_at", { ascending: true });

  // Load real rental catalog to select from
  const { data: catalog } = await supabase
    .from("rental_items")
    .select("id, title, price_per_day")
    .order("title");

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-8">

      <Link href="/admin/orders" className="text-sm underline">
        ← Back to Orders
      </Link>

      <h1 className="text-3xl font-light">{order.name}</h1>

      <p className="text-charcoal/70">{order.phone}</p>
      <p>{order.notes || "No notes"}</p>

      <hr className="my-6 opacity-40" />

      {/* Existing Items */}
      <div>
        <h2 className="text-xl font-semibold mb-3">Items in Order</h2>

        {(!orderItems || orderItems.length === 0) && (
          <p className="text-charcoal/60 text-sm mb-3">No items yet.</p>
        )}

        {orderItems?.map((row: any) => (
          <div key={row.id} className="flex justify-between py-2 border-b">
            <div>{row.rental_items?.title ?? "Unknown Item"}</div>
            <div className="opacity-70">Qty: {row.qty}</div>
          </div>
        ))}
      </div>

      {/* Add Item Form */}
      <form
        action={async (formData) => {
          "use server";
          const supabase = await supabaseServer();
          await supabase.from("order_items").insert({
            order_id: id,
            item_id: formData.get("item_id"),
            qty: Number(formData.get("qty")),
          });
        }}
        className="space-y-4 p-4 border rounded-xl bg-cream/50"
      >
        <h3 className="text-lg font-medium">Add Item</h3>

        <select
          name="item_id"
          className="w-full p-2 border rounded-md bg-white"
          required
        >
          <option value="">Select an item…</option>
          {catalog?.map((it: any) => (
            <option key={it.id} value={it.id}>
              {it.title} — ₪{it.price_per_day}/day
            </option>
          ))}
        </select>

        <input
          name="qty"
          type="number"
          min="1"
          defaultValue="1"
          className="w-full p-2 border rounded-md bg-white"
          required
        />

        <button className="btn-primary w-full">Add to Order</button>
      </form>

      <a
        href={`https://wa.me/${order.phone.replace(/[^0-9]/g, "")}?text=Hi+this+is+Elevate+Events+👋`}
        target="_blank"
        className="btn-outline inline-block"
      >
        Message on WhatsApp
      </a>

    </div>
  );
}
