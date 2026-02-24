import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseServer } from "@/lib/supabase-server";
import { formatDateLabel, showroomOrderReference } from "@/lib/showroom/utils";

function formatDateTime(dateLike: string | null | undefined) {
  if (!dateLike) return "-";
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return dateLike;
  return d.toLocaleString();
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminShowroomOrdersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const admin = await requireAdmin();
  if (!admin.authorized) redirect("/auth");

  const query = await searchParams;
  const status = typeof query.status === "string" ? query.status : "";
  const from = typeof query.from === "string" ? query.from : "";
  const to = typeof query.to === "string" ? query.to : "";

  const supabase = await supabaseServer();
  let builder = supabase
    .from("showroom_order_sessions")
    .select("id, status, customer_name, customer_phone, customer_email, event_date, created_at, submitted_at")
    .order("created_at", { ascending: false });

  if (status && status !== "all") builder = builder.eq("status", status);
  if (from) builder = builder.gte("event_date", from);
  if (to) builder = builder.lte("event_date", to);

  const { data: sessions, error } = await builder;
  if (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-light">Showroom Orders</h1>
        <div className="rounded-xl border bg-red-50 text-red-700 p-4">Failed to load: {error.message}</div>
      </div>
    );
  }

  const sessionIds = (sessions || []).map((s) => s.id);
  const countsBySession = new Map<string, { itemCount: number; totalUnits: number }>();

  if (sessionIds.length > 0) {
    const { data: itemsRows } = await supabase
      .from("showroom_order_items")
      .select("session_id, qty")
      .in("session_id", sessionIds);

    for (const row of itemsRows || []) {
      const current = countsBySession.get(row.session_id) || { itemCount: 0, totalUnits: 0 };
      current.itemCount += 1;
      current.totalUnits += Number(row.qty || 0);
      countsBySession.set(row.session_id, current);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif">Showroom Orders</h1>
          <p className="text-sm text-charcoal/70 mt-1">Scanned showroom orders with inventory reservations.</p>
        </div>
      </div>

      <form className="rounded-xl border bg-white p-4 grid md:grid-cols-4 gap-3 items-end">
        <label className="block">
          <span className="text-xs uppercase tracking-wide opacity-60">Status</span>
          <select name="status" defaultValue={status || "all"} className="mt-1 w-full border rounded-lg px-3 py-2 bg-white">
            <option value="all">All</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="expired">Expired</option>
            <option value="canceled">Canceled</option>
          </select>
        </label>

        <label className="block">
          <span className="text-xs uppercase tracking-wide opacity-60">Event Date From</span>
          <input name="from" type="date" defaultValue={from} className="mt-1 w-full border rounded-lg px-3 py-2 bg-white" />
        </label>

        <label className="block">
          <span className="text-xs uppercase tracking-wide opacity-60">Event Date To</span>
          <input name="to" type="date" defaultValue={to} className="mt-1 w-full border rounded-lg px-3 py-2 bg-white" />
        </label>

        <div className="flex gap-2">
          <button className="btn-primary">Apply</button>
          <Link href="/admin/showroom-orders" className="btn-outline">Reset</Link>
        </div>
      </form>

      <div className="rounded-xl border overflow-hidden bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[var(--ee-sidebar)] border-b border-[var(--ee-border)]">
            <tr>
              <th className="p-3 text-left">Created</th>
              <th className="p-3 text-left">Event Date</th>
              <th className="p-3 text-left">Customer</th>
              <th className="p-3 text-left">Items</th>
              <th className="p-3 text-left">Status</th>
              <th className="p-3 text-left">Reference</th>
            </tr>
          </thead>
          <tbody>
            {(sessions || []).length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-charcoal/70">No showroom orders found.</td>
              </tr>
            )}
            {(sessions || []).map((row) => {
              const counts = countsBySession.get(row.id) || { itemCount: 0, totalUnits: 0 };
              return (
                <tr key={row.id} className="border-b last:border-b-0 hover:bg-cream/40">
                  <td className="p-3">
                    <Link href={`/admin/showroom-orders/${row.id}`} className="underline decoration-dotted underline-offset-4">
                      {formatDateTime(row.created_at)}
                    </Link>
                  </td>
                  <td className="p-3">{formatDateLabel(row.event_date)}</td>
                  <td className="p-3">
                    <div className="font-medium">{row.customer_name}</div>
                    <div className="text-xs opacity-60">{row.customer_phone}</div>
                  </td>
                  <td className="p-3">{counts.itemCount} lines / {counts.totalUnits} units</td>
                  <td className="p-3">
                    <span className="inline-flex rounded-full border px-2 py-1 text-xs uppercase tracking-wide">
                      {row.status}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-xs">{showroomOrderReference(row.id)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
