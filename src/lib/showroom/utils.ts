import type { ShowroomSessionPayload } from "@/lib/showroom/types";

export function showroomOrderReference(id: string) {
  return id.replace(/-/g, "").slice(0, 12).toUpperCase();
}

export function formatDateLabel(dateLike: string) {
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return dateLike;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function escapeHtml(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function showroomSummaryText(payload: ShowroomSessionPayload) {
  return payload.items
    .map((item) => `${item.item_name ?? item.item_code} x ${item.qty}`)
    .join("\n");
}
