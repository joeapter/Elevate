import { supabaseServer } from "@/lib/supabase-server";
import ItemsTable from "@/components/admin/items/ItemsTable";
import ItemModal from "@/components/admin/items/ItemModal";
import AddItemButton from "./AddItemButton"; // ✅ we'll create this small helper client component

export default async function ItemsPage() {
  const supabase = await supabaseServer();

  const { data: items } = await supabase
    .from("items")
    .select("*")
    .order("name");

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-serif">Items</h1>
        <AddItemButton /> {/* ✅ Client component triggers modal */}
      </div>

      <ItemsTable items={items || []} />
    </div>
  );
}
