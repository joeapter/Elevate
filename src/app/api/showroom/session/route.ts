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
  const token = request.nextUrl.searchParams.get("token")?.trim() || "";
  if (!token) {
    return NextResponse.json({ error: "VALIDATION_ERROR", code: "VALIDATION_ERROR", detail: "token is required" }, { status: 400 });
  }

  try {
    const supabase = await supabaseServer();
    const data = await supabaseRpcJson<unknown>(supabase, "showroom_session_get", { p_token: token });
    const payload = coerceShowroomSessionPayload(data);
    return NextResponse.json({ session: payload });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "VALIDATION_ERROR", code: "VALIDATION_ERROR", detail: "invalid JSON body" }, { status: 400 });
  }

  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const eventDate = typeof input.eventDate === "string" ? input.eventDate : "";

  if (!name || !phone || !eventDate) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", code: "VALIDATION_ERROR", detail: "name, phone, and eventDate are required" },
      { status: 400 }
    );
  }

  try {
    const supabase = await supabaseServer();
    const data = await supabaseRpcJson<Record<string, unknown>>(supabase, "showroom_session_create", {
      p_name: name,
      p_phone: phone,
      p_email: email || null,
      p_event_date: eventDate,
    });

    return NextResponse.json({
      sessionId: data?.session_id,
      token: data?.token,
      status: data?.status,
      eventDate: data?.event_date,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
