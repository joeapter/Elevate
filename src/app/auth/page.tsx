"use client";

import { supabaseBrowser } from "@/lib/supabase-browser";
import { useState } from "react";

export default function AuthPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  
  const supabase = supabaseBrowser();

  async function signInWithEmail(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) return setMessage("Something went wrong.");
    setMessage("Check your email for a magic login link!");
  }

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  return (
    <div className="min-h-screen bg-[#f8f5ef] flex justify-center items-center px-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-10 space-y-8 border border-[#e9e4d8]">
        
        <h1 className="text-center text-3xl font-serif text-[#2b2b2b]">
          Welcome to Elevate Events
        </h1>

        <p className="text-center text-sm text-[#6b6b6b]">
          Log in to manage rentals and reservations.
        </p>

        {/* Email Form */}
        <form onSubmit={signInWithEmail} className="space-y-4">
          <label className="text-sm font-medium text-[#3b3b3b]">Email Address</label>
          <input
            type="email"
            className="w-full px-4 py-3 rounded-lg border border-[#ddd5c4] bg-[#faf8f3] focus:border-[#c3b18a] focus:ring-[#c3b18a]"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          
          <button
            type="submit"
            className="w-full py-3 rounded-lg bg-[#2b2b2b] text-white font-medium hover:bg-black transition"
          >
            Send Login Link
          </button>
        </form>

        <div className="relative h-px bg-[#e5ded1] my-6" />

        {/* Google Btn */}
        <button
          onClick={signInWithGoogle}
          className="w-full py-3 rounded-lg border border-[#ddd5c4] bg-white hover:bg-[#f7f4ee] transition font-medium flex items-center justify-center gap-2"
        >
          <img
            src="https://www.svgrepo.com/show/475656/google-color.svg"
            alt="Google"
            className="w-5 h-5"
          />
          Continue with Google
        </button>

        {message && (
          <div className="text-center text-sm text-[#6b6b6b] pt-2">
            {message}
          </div>
        )}
      </div>
    </div>
  );
}
