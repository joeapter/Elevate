import { supabaseBrowser } from "@/lib/supabase-browser";

export default async function GalleryGrid() {
  const supabase = supabaseBrowser();
  const { data, error } = await supabase.storage
    .from("gallery")
    .list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });

  const files = data?.filter((f) => f.name && !f.name.endsWith("/")) || [];

  return (
    <div className="gallery-collage">
      {files.map((file, i) => (
        <div key={file.name} className={`collage-item collage-${(i % 8) + 1}`}>
          <img
            src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/gallery/${file.name}`}
            alt=""
            className="w-full h-full object-cover rounded-xl shadow-sm hover:opacity-90 transition"
          />
        </div>
      ))}
    </div>
  );
}
