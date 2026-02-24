import { supabaseServer } from "@/lib/supabase-server";

export async function requireAdmin() {
  const supabase = await supabaseServer(); // ✅ MUST AWAIT

  // ✅ Get the current user session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { authorized: false, reason: "not_logged_in" };
  }

  // ✅ Check role in profiles table
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    return { authorized: false, reason: "not_admin" };
  }

  return { authorized: true, user, role: profile.role };
}
