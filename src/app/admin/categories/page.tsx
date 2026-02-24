import { supabaseServer } from "@/lib/supabase-server";

export default async function CategoriesPage() {
  const supabase = await supabaseServer();

  const { data: categories } = await supabase
    .from("categories")
    .select("*")
    .order("name");

  return (
    <div>
      <h1 className="text-3xl font-serif mb-6">Categories</h1>

      {(!categories || categories.length === 0) && (
        <p className="text-sm text-gray-500 italic">
          No categories yet.
        </p>
      )}

      <ul className="space-y-2">
        {categories?.map((cat) => (
          <li
            key={cat.id}
            className="p-3 border border-[var(--ee-border)] rounded bg-white"
          >
            {cat.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
