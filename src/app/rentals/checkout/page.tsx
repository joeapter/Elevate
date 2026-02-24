import Link from "next/link";
import { supabaseServer } from "@/lib/supabase-server";
import CheckoutDateSelector from "./CheckoutDateSelector";

export default async function CheckoutPage() {
  const supabase = await supabaseServer();

  // ✅ Check user
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user ?? null;

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center text-xl">
        Please <Link href="/auth" className="underline">log in</Link> to access checkout.
      </div>
    );
  }

  // ✅ Load cart w/ item info
  const { data: cart } = await supabase
    .from("rental_cart")
    .select(`
      id,
      qty,
      total_price,
      price_per_day,
      multiplier,
      items (
        id,
        name,
        slug,
        image_url
      )
    `)
    .eq("user_id", user.id);

  if (!cart || cart.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center text-xl">
        Your cart is empty.
        <div className="mt-4">
          <Link href="/rentals" className="underline">Return to Rentals</Link>
        </div>
      </div>
    );
  }

  // ✅ Calculate total after shared date selection
  const grandTotal = cart.reduce((sum, c) => sum + c.total_price, 0);

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 space-y-12">
      <h1 className="text-4xl font-serif mb-6">Review Your Order</h1>

      {/* ✅ SHARED CALENDAR */}
      <CheckoutDateSelector cartItems={cart} userId={user.id} />

      <div className="space-y-6 pt-8">
        {cart.map((cartItem) => {
          const item = Array.isArray(cartItem.items) ? cartItem.items[0] : cartItem.items;
          return (
            <div
              key={cartItem.id}
              className="border border-cream rounded-xl p-4 flex justify-between items-center"
            >
              <div className="flex items-center gap-4">
                <img
                  src={item?.image_url || "/placeholder.jpg"}
                  className="h-16 w-16 object-contain rounded-md bg-[#F9F6F0]"
                />
                <div>
                  <div className="font-medium">{item?.name}</div>
                  <div className="text-sm opacity-70">Qty: {cartItem.qty}</div>
                </div>
              </div>

              <div className="text-lg font-semibold whitespace-nowrap">
                {cartItem.total_price} ILS
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-between text-xl font-semibold border-t pt-4 border-cream">
        <span>Total</span>
        <span>{grandTotal} ILS</span>
      </div>

      <div className="pt-8 flex justify-end gap-4">
        <form action="/api/create-checkout-session" method="POST">
          <button className="px-6 py-3 rounded-xl bg-charcoal text-white hover:bg-black transition">
            Pay Now
          </button>
        </form>

        <Link
          href="/rentals/checkout/offline"
          className="px-6 py-3 rounded-xl bg-gray-300 hover:bg-black hover:text-white transition"
        >
          Reserve Without Payment
        </Link>
      </div>
    </div>
  );
}
