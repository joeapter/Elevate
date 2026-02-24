export type ShowroomSessionStatus = "draft" | "submitted" | "expired" | "canceled";

export type ShowroomSessionItem = {
  id: string;
  item_id: string;
  qty: number;
  item_name: string | null;
  item_code: string;
  image_url: string | null;
  total_qty?: number;
};

export type ShowroomSessionPayload = {
  id: string;
  token: string;
  status: ShowroomSessionStatus | string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  event_date: string;
  created_at?: string;
  updated_at?: string;
  submitted_at?: string | null;
  canceled_at?: string | null;
  pdf_public_url?: string | null;
  item_count: number;
  total_units: number;
  order_reference?: string;
  items: ShowroomSessionItem[];
};

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid showroom payload");
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function coerceShowroomSessionPayload(value: unknown): ShowroomSessionPayload {
  const row = asRecord(value);
  const itemsRaw = Array.isArray(row.items) ? row.items : [];
  const items: ShowroomSessionItem[] = itemsRaw.map((it) => {
    const item = asRecord(it);
    return {
      id: asString(item.id),
      item_id: asString(item.item_id),
      qty: asNumber(item.qty, 0),
      item_name: asNullableString(item.item_name),
      item_code: asString(item.item_code),
      image_url: asNullableString(item.image_url),
      total_qty: item.total_qty == null ? undefined : asNumber(item.total_qty, 0),
    };
  });

  return {
    id: asString(row.id),
    token: asString(row.token),
    status: asString(row.status),
    customer_name: asString(row.customer_name),
    customer_phone: asString(row.customer_phone),
    customer_email: asNullableString(row.customer_email),
    event_date: asString(row.event_date),
    created_at: asString(row.created_at) || undefined,
    updated_at: asString(row.updated_at) || undefined,
    submitted_at: asNullableString(row.submitted_at),
    canceled_at: asNullableString(row.canceled_at),
    pdf_public_url: asNullableString(row.pdf_public_url),
    item_count: asNumber(row.item_count, items.length),
    total_units: asNumber(
      row.total_units,
      items.reduce((sum, item) => sum + item.qty, 0)
    ),
    order_reference: asString(row.order_reference) || undefined,
    items,
  };
}
