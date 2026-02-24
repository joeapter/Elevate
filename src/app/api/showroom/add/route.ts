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

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "VALIDATION_ERROR", code: "VALIDATION_ERROR", detail: "invalid JSON body" }, { status: 400 });
  }

  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const token = typeof input.token === "string" ? input.token.trim() : "";
  const code = typeof input.code === "string" ? input.code.trim() : "";
  const qty = Number(input.qty);

  if (!token || !code || !Number.isFinite(qty)) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", code: "VALIDATION_ERROR", detail: "token, code, qty are required" },
      { status: 400 }
    );
  }

  try {
    const supabase = await supabaseServer();
    const raw = await supabaseRpcJson<unknown>(supabase, "showroom_session_add_item", {
      p_token: token,
      p_item_code: code,
      p_qty: Math.trunc(qty),
    });
    return NextResponse.json({ session: coerceShowroomSessionPayload(raw) });
  } catch (error) {
    return errorResponse(error);
  }
}
