import GalleryGrid from "@/app/gallery/GalleryGrid";

export default function GalleryPage() {
  return (
    <div className="max-w-7xl mx-auto px-6 py-16">
      <h1 className="text-3xl md:text-4xl font-light text-center mb-12">
        Gallery
      </h1>

      <GalleryGrid />
    </div>
  );
}
