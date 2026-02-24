"use client";

import { useState, useEffect } from "react";
import { DayPicker, DateRange } from "react-day-picker";
import { format } from "date-fns";
import "react-day-picker/dist/style.css";
import { supabaseBrowser } from "@/lib/supabase-browser";

const supabase = supabaseBrowser();

export default function DateSelector({
  itemId,
  totalQty,
  pricePerDay = 50,
}: {
  itemId: string;
  totalQty: number;
  pricePerDay?: number;
}) {
  const [range, setRange] = useState<DateRange | undefined>();
  const [reservedQty, setReservedQty] = useState<number>(0);
  const [qty, setQty] = useState<number>(1);
  const [added, setAdded] = useState(false); // ✅ Track confirmation state

  useEffect(() => {
    async function loadReservations() {
      if (!range?.from || !range?.to) return;

      const prepDate = new Date(range.from);
      prepDate.setDate(prepDate.getDate() - 1);

      const returnDate = new Date(range.to);
      returnDate.setDate(returnDate.getDate() + 1);

      const { data } = await supabase
        .from("rental_reservations")
        .select("qty_reserved, event_start, event_end")
        .eq("item_id", itemId);

      let totalReserved = 0;
      data?.forEach((r) => {
        const resStart = new Date(r.event_start);
        const resEnd = new Date(r.event_end);
        const overlap = !(returnDate < resStart || prepDate > resEnd);
        if (overlap) totalReserved += r.qty_reserved;
      });

      setReservedQty(totalReserved);
    }

    loadReservations();
  }, [range, itemId]);

  const available = totalQty - reservedQty;
  const canReserve = available >= qty && qty >= 1;

  const eventDays =
    range?.from && range?.to
      ? Math.ceil((range.to.getTime() - range.from.getTime()) / (1000 * 60 * 60 * 24)) + 1
      : 0;

  const multiplier = eventDays <= 1 ? 1 : eventDays <= 3 ? 0.8 : 0.6;
  const estimatedTotal =
    eventDays && canReserve ? Math.round(pricePerDay * eventDays * multiplier * qty) : null;

  async function addToCart() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return (window.location.href = "/auth");

    if (!range?.from || !range?.to || !estimatedTotal) return;

    const start = format(range.from, "yyyy-MM-dd");
    const end = format(range.to, "yyyy-MM-dd");

    const { data: existing } = await supabase
      .from("rental_cart")
      .select("*")
      .eq("user_id", user.id)
      .eq("item_id", itemId)
      .eq("event_start", start)
      .eq("event_end", end)
      .maybeSingle();

    if (existing) {
      const newQty = existing.qty + qty;
      const newTotal = Math.round(pricePerDay * eventDays * multiplier * newQty);

      await supabase
        .from("rental_cart")
        .update({ qty: newQty, total_price: newTotal })
        .eq("id", existing.id);
    } else {
      await supabase.from("rental_cart").insert({
        user_id: user.id,
        item_id: itemId,
        qty,
        event_start: start,
        event_end: end,
        price_per_day: pricePerDay,
        multiplier,
        total_price: estimatedTotal,
      });
    }

    // ✅ Button confirmation feedback
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <label className="text-sm font-medium">Quantity</label>
        <input
          type="number"
          min={1}
          max={available > 0 ? available : 1}
          value={qty}
          onChange={(e) => setQty(parseInt(e.target.value) || 1)}
          className="border border-cream rounded-lg px-3 py-2 w-24"
        />
        <div className="text-xs opacity-70">Available: {available} / {totalQty}</div>
      </div>

      <DayPicker
        mode="range"
        selected={range}
        onSelect={setRange}
        numberOfMonths={1}
        className="rounded-xl border border-cream shadow-inner p-3"
      />

      {estimatedTotal !== null && (
        <div className="text-lg font-medium">
          Estimated Rental Cost: <strong>{estimatedTotal} ILS</strong>
        </div>
      )}

      <button
        disabled={!range?.from || !range?.to || !canReserve}
        onClick={addToCart}
        className={`px-6 py-3 rounded-xl bg-gray-600 text-white shadow transition w-40 text-center ${
          !canReserve
            ? "bg-gray-300 cursor-not-allowed"
            : added
            ? "bg-green-600"
            : "bg-charcoal hover:bg-black"
        }`}
      >
        {added ? "Added ✓" : "Add to Cart"}
      </button>
    </div>
  );
}
