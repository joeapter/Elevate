"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import Link from "next/link";

export default function OrdersPage() {
  const supabase = supabaseBrowser();
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("rental_offline_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (error || !data) {
        console.error("Load error:", error);
        return;
      }

      setOrders(data);
    }

    load();
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-light mb-8">Orders</h1>

      {orders.length === 0 && (
        <div className="text-charcoal/70">No orders yet.</div>
      )}

      <div className="space-y-4">
        {orders.map((o) => (
          <Link
            key={o.id}
            href={`/admin/orders/${o.id}`}
            className="block border border-cream bg-white rounded-xl p-4 hover:bg-cream transition"
          >
            <div className="font-medium text-lg">{o.name}</div>

            <div className="text-sm text-charcoal/70">{o.phone}</div>

            <div className="text-sm text-charcoal/80 mt-1">
              {o.notes || "No notes"}
            </div>

            <div className="text-xs mt-2 opacity-60">
              {new Date(o.created_at).toLocaleString()}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
