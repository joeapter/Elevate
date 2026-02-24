import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { supabaseAdminOrNull } from "@/lib/supabase-admin";
import { showroomErrorPayload, showroomErrorStatus } from "@/lib/showroom/errors";
import { sendShowroomOrderEmails } from "@/lib/showroom/email";
import { generateShowroomOrderPdf } from "@/lib/showroom/pdf";
import { supabaseRpcJson } from "@/lib/showroom/rpc";
import { uploadShowroomPdfCopy } from "@/lib/showroom/storage";
import { coerceShowroomSessionPayload } from "@/lib/showroom/types";
import { showroomOrderReference } from "@/lib/showroom/utils";

export const runtime = "nodejs";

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
  if (!token) {
    return NextResponse.json({ error: "VALIDATION_ERROR", code: "VALIDATION_ERROR", detail: "token is required" }, { status: 400 });
  }

  try {
    const supabase = await supabaseServer();
    const beforeRaw = await supabaseRpcJson<unknown>(supabase, "showroom_session_get", { p_token: token });
    const before = coerceShowroomSessionPayload(beforeRaw);

    const raw = await supabaseRpcJson<unknown>(supabase, "showroom_session_submit", { p_token: token });
    const session = coerceShowroomSessionPayload(raw);
    session.order_reference = session.order_reference || showroomOrderReference(session.id);

    const freshSubmit = before.status === "draft";
    let pdfPublicUrl: string | null = session.pdf_public_url ?? null;
    let emailStatus: { sentCustomer?: boolean; sentAdmin?: boolean; skipped?: boolean } | null = null;

    if (freshSubmit) {
      const pdfBytes = await generateShowroomOrderPdf(session);
      const upload = await uploadShowroomPdfCopy({ sessionId: session.id, pdfBytes });
      if (upload?.publicUrl) {
        pdfPublicUrl = upload.publicUrl;
        const admin = supabaseAdminOrNull();
        if (admin) {
          await admin
            .from("showroom_order_sessions")
            .update({ pdf_storage_path: `${upload.bucket}/${upload.path}`, pdf_public_url: upload.publicUrl })
            .eq("id", session.id);
        }
      }
      emailStatus = await sendShowroomOrderEmails({ payload: session, pdfBytes });
    }

    return NextResponse.json({
      success: true,
      submitted: session.status === "submitted",
      orderReference: session.order_reference,
      pdfPublicUrl,
      session,
      email: emailStatus,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
