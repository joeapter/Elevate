// components/admin/TopBar.tsx
"use client";
import { supabaseBrowser } from "@/lib/supabase-browser";

export default function TopBar() {
  async function logout() {
    const supabase = supabaseBrowser();
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <header className="h-14 border-b border-[var(--ee-border)] flex items-center justify-end px-4">
      <button
        onClick={logout}
        className="text-sm px-3 py-1 rounded border border-[var(--ee-border)] hover:bg-[var(--ee-border)]"
      >
        Logout
      </button>
    </header>
  );
}
