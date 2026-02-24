import { supabaseServer } from "@/lib/supabase-server";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServer();
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;

  // ✅ Only allow admins (we will add role logic next)
  if (!user) redirect("/auth");

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className="w-64 bg-white border-r shadow-sm p-6 space-y-4">
        <Link className="block text-lg font-semibold" href="/admin">Dashboard</Link>
        <nav className="space-y-2">
          <Link href="/admin/items" className="block hover:underline">Items</Link>
          <Link href="/admin/categories" className="block hover:underline">Categories</Link>
          <Link href="/admin/orders" className="block hover:underline">Orders</Link>
          <Link href="/admin/showroom-orders" className="block hover:underline">Showroom Orders</Link>
          <Link href="/admin/customers" className="block hover:underline">Customers</Link>
          <Link href="/admin/inventory" className="block hover:underline">Inventory</Link>
        </nav>
      </aside>

      <main className="flex-1 p-10">
        {children}
      </main>
    </div>
  );
}
