import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseServer } from "@/lib/supabase-server";
import {
  loadShowroomReservationSummary,
  loadShowroomSessionPayloadById,
  type ShowroomReservationRow,
} from "@/lib/showroom/loaders";
import { formatDateLabel, showroomOrderReference } from "@/lib/showroom/utils";
import { showroomErrorPayload } from "@/lib/showroom/errors";

function formatDateTime(dateLike: string | null | undefined) {
  if (!dateLike) return "-";
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return dateLike;
  return d.toLocaleString();
}

export default async function AdminShowroomOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  if (!admin.authorized) redirect("/auth");

  const { id } = await params;
  const supabase = await supabaseServer();
  const session = await loadShowroomSessionPayloadById(supabase, id);

  if (!session) {
    return (
      <div className="space-y-4">
        <Link href="/admin/showroom-orders" className="text-sm underline">← Back to showroom orders</Link>
        <div className="rounded-xl border bg-white p-6">Showroom order not found.</div>
      </div>
    );
  }

  const reservations = await loadShowroomReservationSummary(supabase, id);
  const reference = showroomOrderReference(session.id);

  async function cancelAction() {
    "use server";
    const adminCheck = await requireAdmin();
    if (!adminCheck.authorized) redirect("/auth");

    const client = await supabaseServer();
    const { error } = await client.rpc("showroom_session_cancel", { p_session_id: id });
    if (error) {
      const payload = showroomErrorPayload(error);
      throw new Error(payload.detail || payload.code || error.message);
    }

    revalidatePath(`/admin/showroom-orders/${id}`);
    revalidatePath("/admin/showroom-orders");
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link href="/admin/showroom-orders" className="text-sm underline">← Back to showroom orders</Link>
          <h1 className="text-3xl font-serif mt-2">Showroom Order {reference}</h1>
          <p className="text-sm text-charcoal/70 mt-1">
            Created {formatDateTime(session.created_at)} • Status {session.status}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/admin/showroom-orders/${session.id}/pdf`} className="btn-outline">Export PDF</a>
          {session.status !== "canceled" && (
            <form action={cancelAction}>
              <button className="btn-primary" type="submit">Cancel Order</button>
            </form>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl border bg-white p-4 space-y-2">
          <h2 className="text-lg font-semibold">Customer</h2>
          <div className="text-sm"><strong>Name:</strong> {session.customer_name}</div>
          <div className="text-sm"><strong>Phone:</strong> {session.customer_phone}</div>
          <div className="text-sm"><strong>Email:</strong> {session.customer_email || "-"}</div>
          <div className="text-sm"><strong>Event Date:</strong> {formatDateLabel(session.event_date)}</div>
          <div className="text-sm"><strong>Submitted:</strong> {formatDateTime(session.submitted_at)}</div>
          <div className="text-sm"><strong>Canceled:</strong> {formatDateTime(session.canceled_at)}</div>
          {session.pdf_public_url && (
            <div className="text-sm">
              <strong>Stored PDF:</strong> <a href={session.pdf_public_url} target="_blank" className="underline">Open</a>
            </div>
          )}
        </div>

        <div className="rounded-2xl border bg-white p-4 space-y-2">
          <h2 className="text-lg font-semibold">Summary</h2>
          <div className="text-sm"><strong>Item Lines:</strong> {session.item_count}</div>
          <div className="text-sm"><strong>Total Units:</strong> {session.total_units}</div>
          <div className="text-sm"><strong>Reservation Rows:</strong> {reservations.length}</div>
        </div>
      </div>

      <div className="rounded-2xl border bg-white p-4 space-y-4">
        <h2 className="text-lg font-semibold">Line Items</h2>
        {session.items.length === 0 && <p className="text-sm text-charcoal/70">No items in this showroom order.</p>}
        <div className="space-y-3">
          {session.items.map((item) => (
            <div key={item.id} className="flex gap-3 items-center border rounded-xl p-3">
              <img
                src={item.image_url || "/placeholder.jpg"}
                alt={item.item_name || item.item_code}
                className="h-16 w-16 rounded-lg object-cover border bg-ivory"
              />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{item.item_name || item.item_code}</div>
                <div className="text-xs opacity-60">{item.item_code}</div>
              </div>
              <div className="text-sm font-medium">Qty: {item.qty}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border bg-white p-4 space-y-3">
        <h2 className="text-lg font-semibold">Reservations Summary</h2>
        {reservations.length === 0 && (
          <p className="text-sm text-charcoal/70">No showroom reservation rows found (draft/canceled orders may have none).</p>
        )}
        {reservations.map((row: ShowroomReservationRow) => (
          <div key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b last:border-b-0 py-2 text-sm">
            <span className="font-mono text-xs">{row.id.slice(0, 8)}</span>
            <span>Item: {row.item_id}</span>
            <span>Qty: {row.qty_reserved}</span>
            <span>{formatDateLabel(row.event_start)} → {formatDateLabel(row.event_end)}</span>
            <span className="uppercase text-xs opacity-60">{row.source_type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
