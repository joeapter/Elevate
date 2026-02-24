"use client";

import { useState } from "react";
import ItemModal from "@/components/admin/items/ItemModal";

export default function AddItemButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="px-4 py-2 rounded bg-black text-white hover:bg-gray-600"
      >
        + Add New Item
      </button>

      <ItemModal open={open} onClose={() => setOpen(false)} item={null} />
    </>
  );
}
