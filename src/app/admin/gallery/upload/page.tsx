"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useAuth } from "@/context/AuthContext";

export default function GalleryUploadPage() {
  const { user } = useAuth();
  const role = (user as any)?.role; // read role from user object
  const supabase = supabaseBrowser();
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploading, setUploading] = useState(false);

  // ✅ Only allow ADMIN
  if (!user || role !== "admin") {
    return (
      <div className="max-w-3xl mx-auto py-20 text-center text-charcoal/80">
        Access denied. Admins only.
      </div>
    );
  }

  async function handleUpload() {
    if (!files?.length) return;

    setUploading(true);

    for (const file of Array.from(files)) {
      const filename = `${Date.now()}-${file.name}`;
      await supabase.storage.from("gallery").upload(filename, file);
    }

    setUploading(false);
    alert("Upload complete ✅");
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-20">
      <h1 className="text-2xl font-light text-center mb-8">Upload Gallery Images</h1>

      <input
        type="file"
        multiple
        accept="image/*"
        onChange={(e) => setFiles(e.target.files)}
        className="block w-full border border-charcoal/20 rounded-lg p-3 bg-white shadow-sm"
      />

      <button
        onClick={handleUpload}
        disabled={uploading}
        className="mt-6 w-full py-3 rounded-lg bg-black text-white hover:bg-black/80 transition disabled:opacity-50"
      >
        {uploading ? "Uploading…" : "Upload"}
      </button>
    </div>
  );
}
