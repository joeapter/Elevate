"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSupabase } from "@/app/supabase-provider";

export default function AuthCallback() {
  const supabase = useSupabase();
  const router = useRouter();

  useEffect(() => {
    async function finishLogin() {
      await supabase.auth.getSession(); // Forces session hydration
      router.replace("/rentals"); // Where to send user after login
    }
    finishLogin();
  }, [supabase, router]);

  return (
    <div className="p-10 text-center text-lg">
      Signing you in...
    </div>
  );
}
