"use client";

import { useState, useEffect } from "react";
import { DayPicker, DateRange } from "react-day-picker";
import "react-day-picker/dist/style.css";
import { format } from "date-fns";
import { supabaseBrowser } from "@/lib/supabase-browser";

const supabase = supabaseBrowser();

export default function CheckoutDateSelector({
  cartItems,
  userId,
}: {
  cartItems: any[];
  userId: string;
}) {
  const [range, setRange] = useState<DateRange | undefined>();
  const [updating, setUpdating] = useState(false);

  const eventDays =
    range?.from && range?.to
      ? Math.ceil((range.to.getTime() - range.from.getTime()) / (1000 * 60 * 60 * 24)) + 1
      : 0;

  // ✅ Pricing rule stays:
  // 1 day: 1.0
  // 2-3 days: 0.8
  // 4+ days: 0.6
  const multiplier =
    eventDays <= 1 ? 1 : eventDays <= 3 ? 0.8 : 0.6;

  async function applyDatesToCart() {
    if (!range?.from || !range?.to) return;
    setUpdating(true);

    const start = format(range.from, "yyyy-MM-dd");
    const end = format(range.to, "yyyy-MM-dd");

    for (const cart of cartItems) {
      const newTotal = Math.round(cart.price_per_day * eventDays * multiplier * cart.qty);

      await supabase
        .from("rental_cart")
        .update({
          event_start: start,
          event_end: end,
          multiplier,
          total_price: newTotal,
        })
        .eq("id", cart.id);
    }

    setUpdating(false);
  }

  // ✅ Recalculate totals immediately when the date range is selected
  useEffect(() => {
    if (range?.from && range?.to) applyDatesToCart();
  }, [range]);

  return (
    <div className="space-y-4 border border-cream rounded-2xl p-5 bg-[#faf8f4]">
      <h2 className="text-xl font-serif">Select Event Dates</h2>

      <DayPicker
        mode="range"
        selected={range}
        onSelect={setRange}
        numberOfMonths={1}
        className="rounded-xl border border-cream shadow-inner p-3 bg-white"
      />

      {!range?.from || !range?.to ? (
        <p className="text-sm text-red-600">Please select your event dates to continue.</p>
      ) : (
        <p className="text-sm text-gray-600">
          Selected:{" "}
          <strong>
            {format(range.from, "MMM d")} → {format(range.to, "MMM d")}
          </strong>{" "}
          ({eventDays} day{eventDays > 1 ? "s" : ""}, multiplier {multiplier})
        </p>
      )}

      {updating ? (
        <div className="text-sm text-gray-500">Updating prices…</div>
      ) : null}
    </div>
  );
}
