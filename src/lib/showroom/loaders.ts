import type { SupabaseClient } from "@supabase/supabase-js";
import { coerceShowroomSessionPayload, type ShowroomSessionPayload } from "@/lib/showroom/types";

type ShowroomItemJoinRow = {
  id: string;
  item_id: string;
  qty: number;
  items:
    | {
        id: string;
        name: string | null;
        slug?: string | null;
        barcode?: string | null;
        image_url?: string | null;
        quantity?: number | null;
      }
    | Array<{
        id: string;
        name: string | null;
        slug?: string | null;
        barcode?: string | null;
        image_url?: string | null;
        quantity?: number | null;
      }>
    | null;
};

export type ShowroomReservationRow = {
  id: string;
  item_id: string;
  event_start: string;
  event_end: string;
  qty_reserved: number;
  source_type: string | null;
  source_id: string | null;
  created_at: string;
};

export async function loadShowroomSessionPayloadById(
  supabase: SupabaseClient,
  sessionId: string
) {
  const { data: session, error: sessionError } = await supabase
    .from("showroom_order_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (sessionError || !session) {
    return null;
  }

  const { data: rows, error: itemsError } = await supabase
    .from("showroom_order_items")
    .select(`
      id,
      item_id,
      qty,
      items:item_id (
        id,
        name,
        slug,
        barcode,
        image_url,
        quantity
      )
    `)
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });

  if (itemsError) {
    throw itemsError;
  }

  const typedRows = (rows || []) as unknown as ShowroomItemJoinRow[];

  const payload: ShowroomSessionPayload = coerceShowroomSessionPayload({
    ...session,
    items: typedRows.map((row) => {
      const item = Array.isArray(row.items) ? row.items[0] : row.items;
      return {
        id: row.id,
        item_id: row.item_id,
        qty: row.qty,
        item_name: item?.name ?? null,
        item_code: item?.barcode || item?.slug || item?.id || row.item_id,
        image_url: item?.image_url ?? null,
        total_qty: item?.quantity ?? undefined,
      };
    }),
    item_count: typedRows.length,
    total_units: typedRows.reduce((sum, row) => sum + (Number(row.qty) || 0), 0),
  });

  return payload;
}

export async function loadShowroomReservationSummary(
  supabase: SupabaseClient,
  sessionId: string
) {
  const { data, error } = await supabase
    .from("rental_reservations")
    .select("id, item_id, event_start, event_end, qty_reserved, source_type, source_id, created_at")
    .eq("source_type", "showroom")
    .eq("source_id", sessionId)
    .order("created_at", { ascending: true });

  if (error) {
    return [];
  }

  return ((data || []) as unknown as ShowroomReservationRow[]);
}
