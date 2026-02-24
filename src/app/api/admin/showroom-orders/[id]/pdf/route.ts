import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseServer } from "@/lib/supabase-server";
import { loadShowroomSessionPayloadById } from "@/lib/showroom/loaders";
import { generateShowroomOrderPdf } from "@/lib/showroom/pdf";
import { showroomOrderReference } from "@/lib/showroom/utils";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const supabase = await supabaseServer();
  const payload = await loadShowroomSessionPayloadById(supabase, id);

  if (!payload) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  payload.order_reference = payload.order_reference || showroomOrderReference(payload.id);
  const pdf = await generateShowroomOrderPdf(payload);

  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename=showroom-order-${payload.order_reference}.pdf`,
      "cache-control": "no-store",
    },
  });
}
