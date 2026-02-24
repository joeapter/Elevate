"use client";

import { useState, useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import ItemModal from "./ItemModal";

export type Item = {
  id: string;
  name: string;
  category: string | null;
  quantity: number;
  price: number;
  image_url: string | null;
  barcode?: string | null;
};

export type Category = { name: string };

export default function ItemsTable({ items }: { items: Item[] }) {
  const supabase = supabaseBrowser();

  const [rows, setRows] = useState<Item[]>(items);
  const [editing, setEditing] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");

  // Modal state
  const [modalItem, setModalItem] = useState<Item | null>(null);

  useEffect(() => {
    async function loadCategories() {
      const { data } = await supabase
        .from("categories")
        .select("name")
        .order("name");

      setCategories((data as Category[]) ?? []);
    }
    loadCategories();
  }, []);

  async function saveRow(id: string) {
    const row = rows.find((r) => r.id === id);
    if (!row) return;

    await supabase
      .from("items")
      .update({
        name: row.name,
        category: row.category,
        quantity: row.quantity,
        price: row.price,
      })
      .eq("id", id);

    setEditing(null);
  }

  function updateRow(id: string, field: keyof Item, value: string | number) {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, [field]: field === "price" || field === "quantity" ? Number(value) : value }
          : r
      )
    );
  }

  const filtered = rows.filter((i) =>
    i.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <div className="border border-[var(--ee-border)] rounded-lg overflow-hidden">
        <div className="p-3 flex justify-between items-center bg-[var(--ee-sidebar)] border-b border-[var(--ee-border)]">
          <input
            placeholder="Search items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-2 border rounded w-64 border-[var(--ee-border)] bg-white"
          />
        </div>

        <table className="w-full text-sm">
          <thead className="bg-[var(--ee-sidebar)] border-b border-[var(--ee-border)]">
            <tr>
              <th className="p-3 text-left">Image</th>
              <th className="p-3 text-left">Name</th>
              <th className="p-3 text-left">Category</th>
              <th className="p-3 text-left">Qty</th>
              <th className="p-3 text-left">Price</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((item) => (
              <tr key={item.id} className="border-b border-[var(--ee-border)]">
                <td className="p-3">
                  <img
                    src={item.image_url || "/placeholder.jpg"}
                    className="h-12 w-12 object-cover rounded"
                  />
                </td>

                <td className="p-3">
                  {editing === item.id ? (
                    <input
                      value={item.name}
                      onChange={(e) => updateRow(item.id, "name", e.target.value)}
                      className="border p-1 rounded w-full"
                    />
                  ) : (
                    item.name
                  )}
                </td>

                <td className="p-3">
                  {editing === item.id ? (
                    <select
                      value={item.category || ""}
                      onChange={(e) => updateRow(item.id, "category", e.target.value)}
                      className="border p-1 rounded w-full"
                    >
                      <option value="">Select...</option>
                      {categories.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    item.category
                  )}
                </td>

                <td className="p-3">
                  {editing === item.id ? (
                    <input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => updateRow(item.id, "quantity", e.target.value)}
                      className="border p-1 rounded w-16"
                    />
                  ) : (
                    item.quantity
                  )}
                </td>

                <td className="p-3">
                  {editing === item.id ? (
                    <input
                      type="number"
                      value={item.price}
                      onChange={(e) => updateRow(item.id, "price", e.target.value)}
                      className="border p-1 rounded w-20"
                    />
                  ) : (
                    `₪${item.price}`
                  )}
                </td>

                <td className="p-3 text-right space-x-2">

                  {editing === item.id ? (
                    <button
                      onClick={() => saveRow(item.id)}
                      className="btn-primary"
                    >
                      Save
                    </button>
                  ) : (
                    <button
                      onClick={() => setEditing(item.id)}
                      className="btn-outline"
                    >
                      Edit
                    </button>
                  )}

                  <button
                    onClick={() => setModalItem(item)}
                    className="btn-admin"
                  >
                    Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ItemModal
        open={!!modalItem}
        item={modalItem}
        onClose={() => setModalItem(null)}
      />
    </>
  );
}
