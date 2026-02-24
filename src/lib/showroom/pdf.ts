import { promises as fs } from "node:fs";
import path from "node:path";
import { PDFDocument, PDFPage, StandardFonts, rgb } from "pdf-lib";
import type { ShowroomSessionPayload } from "@/lib/showroom/types";
import { formatDateLabel, showroomOrderReference } from "@/lib/showroom/utils";

async function loadLogoBytes() {
  try {
    const p = path.join(process.cwd(), "public", "logo.png");
    return await fs.readFile(p);
  } catch {
    return null;
  }
}

async function fetchImageBytes(url: string | null) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("png") && !contentType.includes("jpeg") && !contentType.includes("jpg")) {
      return null;
    }
    const arr = await res.arrayBuffer();
    return { bytes: new Uint8Array(arr), contentType };
  } catch {
    return null;
  }
}

function drawRowLines(page: PDFPage, y: number, width: number) {
  page.drawLine({ start: { x: 40, y }, end: { x: width - 40, y }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });
}

export async function generateShowroomOrderPdf(payload: ShowroomSessionPayload) {
  const doc = await PDFDocument.create();
  let page = doc.addPage([595.28, 841.89]); // A4
  const width = page.getWidth();
  const height = page.getHeight();

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let y = height - 40;
  const logoBytes = await loadLogoBytes();
  if (logoBytes) {
    try {
      const logo = await doc.embedPng(logoBytes);
      const maxW = 150;
      const scale = maxW / logo.width;
      const h = logo.height * scale;
      page.drawImage(logo, { x: 40, y: y - h, width: maxW, height: h });
      y -= h + 14;
    } catch {
      // ignore logo decode issues
    }
  }

  const reference = payload.order_reference || showroomOrderReference(payload.id);
  page.drawText("Showroom Scan Order", { x: 40, y, size: 18, font: bold, color: rgb(0.1, 0.1, 0.1) });
  y -= 24;
  page.drawText(`Order Ref: ${reference}`, { x: 40, y, size: 11, font });
  y -= 16;
  page.drawText(`Event Date: ${formatDateLabel(payload.event_date)}`, { x: 40, y, size: 11, font });
  y -= 16;
  page.drawText(`Customer: ${payload.customer_name}`, { x: 40, y, size: 11, font });
  y -= 16;
  page.drawText(`Phone: ${payload.customer_phone}`, { x: 40, y, size: 11, font });
  if (payload.customer_email) {
    y -= 16;
    page.drawText(`Email: ${payload.customer_email}`, { x: 40, y, size: 11, font });
  }

  y -= 24;
  drawRowLines(page, y, width);
  y -= 18;
  page.drawText("Image", { x: 40, y, size: 10, font: bold });
  page.drawText("Item", { x: 120, y, size: 10, font: bold });
  page.drawText("Qty", { x: width - 70, y, size: 10, font: bold });
  y -= 10;
  drawRowLines(page, y, width);
  y -= 16;

  for (const item of payload.items) {
    const rowHeight = 56;
    if (y - rowHeight < 60) {
      page = doc.addPage([595.28, 841.89]);
      y = page.getHeight() - 50;
      page.drawText(`Showroom Order ${reference} (cont.)`, { x: 40, y, size: 14, font: bold });
      y -= 24;
      drawRowLines(page, y, width);
      y -= 16;
    }

    const imageX = 40;
    const imageY = y - 36;
    page.drawRectangle({ x: imageX, y: imageY, width: 64, height: 40, borderWidth: 0.5, borderColor: rgb(0.85, 0.85, 0.85) });

    const img = await fetchImageBytes(item.image_url);
    if (img) {
      try {
        const embedded = img.contentType.includes("png")
          ? await doc.embedPng(img.bytes)
          : await doc.embedJpg(img.bytes);
        const maxW = 60;
        const maxH = 36;
        const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
        const drawW = embedded.width * scale;
        const drawH = embedded.height * scale;
        page.drawImage(embedded, {
          x: imageX + (64 - drawW) / 2,
          y: imageY + (40 - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      } catch {
        // ignore image decode issues
      }
    }

    const itemLabel = item.item_name || item.item_code;
    page.drawText(itemLabel.slice(0, 42), { x: 120, y: y - 6, size: 11, font });
    page.drawText(`Code: ${item.item_code}`.slice(0, 52), { x: 120, y: y - 22, size: 9, font, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(String(item.qty), { x: width - 62, y: y - 12, size: 12, font: bold });

    y -= rowHeight;
    drawRowLines(page, y + 8, width);
  }

  y -= 14;
  page.drawText(`Total units: ${payload.total_units}`, { x: 40, y, size: 11, font: bold });

  return await doc.save();
}
