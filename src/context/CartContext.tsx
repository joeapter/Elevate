"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useAuth } from "@/context/AuthContext";

const supabase = supabaseBrowser();

// ✅ New CartItem type (matches new DB shape)
export type CartItem = {
  id: string;
  qty: number;
  total_price: number;
  event_start: string;
  event_end: string;
  item: {
    id: string;
    name: string;
    slug: string;
    image_url: string | null;
    price: number;
  } | null;
};

type CartContextType = {
  cart: CartItem[];
  refreshCart: () => Promise<void>;
};

const CartContext = createContext<CartContextType>({
  cart: [],
  refreshCart: async () => {},
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartItem[]>([]);

  async function refreshCart() {
    // ✅ If no logged-in user (Admin Panel / Public pages) → empty cart, no error
    if (!user?.id) {
      setCart([]);
      return;
    }

    const { data, error } = await supabase
      .from("rental_cart")
      .select(`
        id,
        qty,
        total_price,
        event_start,
        event_end,
        items (
          id,
          name,
          slug,
          image_url,
          price
        )
      `)
      .eq("user_id", user.id);

    // ✅ Gracefully handle missing data
    if (error || !data) {
      setCart([]);
      return;
    }

    // ✅ Normalize to CartItem[]
    const parsed = data.map((row: any): CartItem => ({
      id: row.id,
      qty: row.qty,
      total_price: row.total_price,
      event_start: row.event_start,
      event_end: row.event_end,
      item: Array.isArray(row.items) ? row.items[0] : row.items,
    }));

    setCart(parsed);
  }

  useEffect(() => {
    refreshCart();
  }, [user?.id]);

  return (
    <CartContext.Provider value={{ cart, refreshCart }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
