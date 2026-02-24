import type { SupabaseClient } from "@supabase/supabase-js";

export async function supabaseRpcJson<T = unknown>(
  supabase: SupabaseClient,
  fn: string,
  args?: Record<string, unknown>
) {
  const { data, error } = await supabase.rpc(fn, args || {});
  if (error) throw error;
  return data as T;
}
