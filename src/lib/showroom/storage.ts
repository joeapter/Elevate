import { supabaseAdminOrNull } from "@/lib/supabase-admin";

export async function uploadShowroomPdfCopy(params: {
  sessionId: string;
  pdfBytes: Uint8Array;
}) {
  const supabase = supabaseAdminOrNull();
  if (!supabase) return null;

  const bucket = process.env.SHOWROOM_PDF_BUCKET || "showroom-orders";
  const path = `${params.sessionId}.pdf`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, params.pdfBytes, {
      contentType: "application/pdf",
      upsert: true,
    });

  if (error) {
    console.error("Showroom PDF upload failed:", error);
    return null;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return {
    bucket,
    path,
    publicUrl: data.publicUrl,
  };
}
