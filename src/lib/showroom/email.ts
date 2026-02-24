import { Resend } from "resend";
import type { ShowroomSessionPayload } from "@/lib/showroom/types";
import { escapeHtml, formatDateLabel, showroomOrderReference } from "@/lib/showroom/utils";

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) return null;
  return {
    resend: new Resend(apiKey),
    from,
  };
}

export async function sendShowroomOrderEmails(params: {
  payload: ShowroomSessionPayload;
  pdfBytes: Uint8Array;
}) {
  const client = getResend();
  if (!client) return { sentCustomer: false, sentAdmin: false, skipped: true };

  const adminEmail = process.env.ADMIN_EMAIL || process.env.SHOWROOM_ADMIN_EMAIL || "";
  const { payload, pdfBytes } = params;
  const ref = payload.order_reference || showroomOrderReference(payload.id);
  const attachment = {
    filename: `showroom-order-${ref}.pdf`,
    content: Buffer.from(pdfBytes),
    contentType: "application/pdf",
  };

  const itemsHtml = payload.items
    .map(
      (item) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;">${escapeHtml(
          item.item_name || item.item_code
        )}<br/><span style="color:#666;font-size:12px;">${escapeHtml(
          item.item_code
        )}</span></td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right;">${item.qty}</td></tr>`
    )
    .join("");

  const commonHtml = `
    <p><strong>Order Ref:</strong> ${escapeHtml(ref)}</p>
    <p><strong>Event Date:</strong> ${escapeHtml(formatDateLabel(payload.event_date))}</p>
    <p><strong>Customer:</strong> ${escapeHtml(payload.customer_name)}</p>
    <p><strong>Phone:</strong> ${escapeHtml(payload.customer_phone)}</p>
    ${payload.customer_email ? `<p><strong>Email:</strong> ${escapeHtml(payload.customer_email)}</p>` : ""}
    <table style="width:100%;border-collapse:collapse;margin-top:8px;">
      <thead><tr><th style="text-align:left;padding:6px 8px;border-bottom:1px solid #ccc;">Item</th><th style="text-align:right;padding:6px 8px;border-bottom:1px solid #ccc;">Qty</th></tr></thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <p style="margin-top:8px;"><strong>Total Units:</strong> ${payload.total_units}</p>
  `;

  let sentCustomer = false;
  let sentAdmin = false;

  if (payload.customer_email) {
    try {
      await client.resend.emails.send({
        from: client.from,
        to: payload.customer_email,
        subject: `Your Elevate Showroom Order (${ref})`,
        html: `<h2>Thank you for your showroom order</h2>${commonHtml}`,
        attachments: [attachment],
      });
      sentCustomer = true;
    } catch (error) {
      console.error("Showroom customer email failed:", error);
    }
  }

  if (adminEmail) {
    try {
      await client.resend.emails.send({
        from: client.from,
        to: adminEmail,
        subject: `New Showroom Scan Order (${ref})`,
        html: `<h2>New showroom scan order submitted</h2>${commonHtml}`,
      });
      sentAdmin = true;
    } catch (error) {
      console.error("Showroom admin email failed:", error);
    }
  }

  return { sentCustomer, sentAdmin, skipped: false };
}
