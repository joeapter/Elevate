"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSupabase } from "@/app/supabase-provider";

export default function CartPage() {
  const supabase = useSupabase();
  const [user, setUser] = useState<any>(null);
  const [cart, setCart] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      // ✅ Get session correctly with @supabase/ssr client
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const currentUser = session?.user ?? null;
      setUser(currentUser);

      if (!currentUser) {
        setLoading(false);
        return;
      }

      // ✅ Fetch cart for the logged in user
      const { data, error } = await supabase
        .from("rental_cart")
        .select(`
          id,
          qty,
          total_price,
          event_start,
          event_end,
          rental_items ( title, slug )
        `)
        .eq("user_id", currentUser.id);

      if (error) console.error("CART LOAD ERROR:", error);

      setCart(data ?? []);
      setLoading(false);
    }

    load();
  }, [supabase]);

  if (loading) {
    return <div className="p-10 text-center text-lg">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center text-xl">
        Please{" "}
        <Link href="/auth" className="underline">
          log in
        </Link>{" "}
        to view your cart.
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center text-xl">
        Your cart is empty.
        <div className="mt-4">
          <Link href="/rentals" className="underline">
            Continue browsing rentals
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 space-y-10">
      <h1 className="text-4xl font-serif mb-10">Your Rental Cart</h1>

      <div className="space-y-6">
        {cart.map((item) => (
          <div
            key={item.id}
            className="border border-cream rounded-xl p-5 flex justify-between items-center"
          >
            <div>
              <div className="font-medium">{item.rental_items.title}</div>
              <div className="text-sm opacity-70">
                {item.event_start} → {item.event_end}
              </div>
              <div className="text-sm">Qty: {item.qty}</div>
            </div>

            <div className="text-lg font-semibold">{item.total_price} ILS</div>
          </div>
        ))}
      </div>

      <div className="pt-8 flex justify-end gap-4">
        <Link
          href="/rentals/checkout/offline"
          className="px-6 py-3 rounded-xl bg-gray-600 border-white text-white hover:bg-black hover:text-white transition"
        >
          Reserve Without Payment
        </Link>
      </div>
    </div>
  );
}
