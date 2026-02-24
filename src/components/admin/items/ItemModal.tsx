"use client";

import { useState, useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

export type Item = {
  id: string;
  name: string;
  category: string | null;
  quantity: number;
  price: number;
  image_url: string | null;
  barcode?: string | null;
  description?: string | null; // ✅ now included
  color?: string | null;       // ✅ now included
};

export type Category = { name: string };
type ItemImage = { id: string; url: string; item_id?: string | null; sort_order?: number | null };

interface ItemModalProps {
  open: boolean;
  onClose: () => void;
  item: Item | null;
}

export default function ItemModal({ open, onClose, item }: ItemModalProps) {
  const supabase = supabaseBrowser();
  const isEdit = !!item;

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [price, setPrice] = useState<number>(0);
  const [barcode, setBarcode] = useState("");

  // ✅ new fields
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("");

  const [images, setImages] = useState<ItemImage[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  async function loadImages() {
    if (!item?.id) return;
    const { data } = await supabase
      .from("item_images")
      .select("*")
      .eq("item_id", item.id)
      .order("sort_order");

    setImages((data as ItemImage[] | null) ?? []);
    setActiveIndex(0);
  }

  useEffect(() => {
    setName(item?.name ?? "");
    setCategory(item?.category ?? "");
    setQuantity(item?.quantity ?? 1);
    setPrice(item?.price ?? 0);
    setBarcode(item?.barcode ?? "");
    setDescription(item?.description ?? ""); // ✅ load description
    setColor(item?.color ?? "");             // ✅ load color
    loadImages();
  }, [item]);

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

  async function handleUploadImages(files: FileList | null) {
    if (!files || !item?.id) return;

    for (const file of Array.from(files)) {
      const cleanName = file.name.toLowerCase().replace(/[^a-z0-9.\-_]/g, "-");
      const fileName = `${item.id}-${Date.now()}-${cleanName}`;

      const { error } = await supabase.storage
        .from("items")
        .upload(fileName, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (error) continue;

      const { data } = supabase.storage.from("items").getPublicUrl(fileName);

      await supabase.from("item_images").insert({
        item_id: item.id,
        url: data.publicUrl,
      });
    }

    loadImages();
  }

  async function save() {
    const mainImage = images[activeIndex]?.url ?? images[0]?.url ?? null;

    if (isEdit && item) {
      await supabase
        .from("items")
        .update({
          name,
          category,
          quantity,
          price,
          barcode: barcode.trim() || null,
          description, // ✅ save description
          color,       // ✅ save color
          image_url: mainImage,
        })
        .eq("id", item.id);
    } else {
      const { data: inserted } = await supabase
        .from("items")
        .insert({
          name,
          category,
          quantity,
          price,
          barcode: barcode.trim() || null,
          description,
          color,
          image_url: mainImage,
        })
        .select()
        .single();

      if (inserted && images.length > 0) {
        for (const img of images) {
          await supabase.from("item_images").update({ item_id: inserted.id }).eq("id", img.id);
        }
      }
    }

    onClose();
    window.location.reload();
  }

  async function deleteImage(id: string) {
    await supabase.from("item_images").delete().eq("id", id);
    loadImages();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-6 z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl space-y-6 border shadow-lg">

        <h2 className="text-2xl font-serif">
          {isEdit ? "Edit Item" : "Add Item"}
        </h2>

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full border p-2 rounded"
          placeholder="Item Name"
        />

        <select
          value={category ?? ""}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full border p-2 rounded"
        >
          <option value="">Select category...</option>
          {categories.map((c) => (
            <option key={c.name} value={c.name}>{c.name}</option>
          ))}
        </select>

        {/* ✅ COLOR */}
        <input
          value={barcode}
          onChange={(e) => setBarcode(e.target.value)}
          className="w-full border p-2 rounded"
          placeholder="Barcode / Scan Code"
        />

        {/* ✅ COLOR */}
        <input
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="w-full border p-2 rounded"
          placeholder="Color (e.g., Blue, Natural, White, Gold)"
        />

        {/* ✅ DESCRIPTION */}
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full border p-2 rounded min-h-[100px]"
          placeholder="Description..."
        />

        <div className="grid grid-cols-2 gap-3">
          <input type="number" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="border p-2 rounded" />
          <input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} className="border p-2 rounded" />
        </div>

        <div>
          <div className="text-sm mb-2 font-medium">Upload Images</div>
          <input type="file" multiple onChange={(e) => handleUploadImages(e.target.files)} />
        </div>

        {images.length > 0 && (
          <div className="space-y-3">
            <div className="w-full h-64 bg-gray-100 rounded-lg overflow-hidden">
              <img src={images[activeIndex]?.url} className="object-cover w-full h-full" />
            </div>

            <div className="flex gap-2 overflow-x-auto">
              {images.map((img, i) => (
                <div key={img.id} className="relative group">
                  <button onClick={() => setActiveIndex(i)} className={`h-16 w-16 border rounded overflow-hidden ${i === activeIndex ? "border-black" : "border-gray-300"}`}>
                    <img src={img.url} className="object-cover w-full h-full" />
                  </button>

                  <button
                    onClick={() => deleteImage(img.id)}
                    className="absolute -top-2 -right-2 bg-black/70 text-white rounded-full h-6 w-6 text-xs opacity-0 group-hover:opacity-100 transition"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4">
          <button onClick={onClose} className="px-4 py-2 border rounded">Cancel</button>
          <button onClick={save} className="px-4 py-2 rounded bg-black text-white hover:bg-gray-700">Save</button>
        </div>

      </div>
    </div>
  );
}
