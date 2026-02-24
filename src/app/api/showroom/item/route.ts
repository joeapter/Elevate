import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { showroomErrorPayload, showroomErrorStatus } from "@/lib/showroom/errors";
import { supabaseRpcJson } from "@/lib/showroom/rpc";
import { coerceShowroomSessionPayload } from "@/lib/showroom/types";

function errorResponse(error: unknown, fallbackStatus = 500) {
  const payload = showroomErrorPayload(error);
  const status = payload.code ? showroomErrorStatus(payload.code) : fallbackStatus;
  return NextResponse.json({ error: payload.code, code: payload.code, detail: payload.detail }, { status });
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")?.trim() || "";
  const token = request.nextUrl.searchParams.get("token")?.trim() || "";

  if (!code || !token) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", code: "VALIDATION_ERROR", detail: "code and token are required" },
      { status: 400 }
    );
  }

  try {
    const supabase = await supabaseServer();
    const sessionRaw = await supabaseRpcJson<unknown>(supabase, "showroom_session_get", { p_token: token });
    const session = coerceShowroomSessionPayload(sessionRaw);

    const { data, error } = await supabase.rpc("get_item_availability_for_date", {
      p_item_code: code,
      p_event_date: session.event_date,
    });

    if (error) throw error;

    const row = Array.isArray(data) ? data[0] : null;
    if (!row) {
      return NextResponse.json({ error: "ITEM_NOT_FOUND", code: "ITEM_NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({
      item: {
        id: row.item_id,
        name: row.item_name,
        code: row.item_code,
        imageUrl: row.image_url,
        totalQty: row.total_qty,
        reservedQty: row.reserved_qty,
        availableQty: row.available_qty,
        eventDate: row.event_date,
      },
      session: {
        id: session.id,
        status: session.status,
        eventDate: session.event_date,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
