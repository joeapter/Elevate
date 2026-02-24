"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function ShowroomStartForm() {
  const router = useRouter();
  const minDate = useMemo(() => todayIso(), []);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [eventDate, setEventDate] = useState(minDate);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !phone.trim() || !eventDate) {
      setError("Name, phone, and event date are required.");
      return;
    }

    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email or leave it blank.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/showroom/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          eventDate,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) {
        setError(data?.detail || data?.error || "Could not start showroom session.");
        return;
      }

      sessionStorage.setItem("showroom_token", data.token);
      router.push(`/showroom/scan?token=${encodeURIComponent(data.token)}`);
    } catch (err) {
      console.error(err);
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-8 md:py-12">
      <div className="card-soft space-y-6">
        <div>
          <div className="eyebrow">Showroom</div>
          <h1 className="section-title">Start Scan Order</h1>
          <p className="mt-2 text-sm opacity-80">
            Enter customer details once, then scan items for the selected event date.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block">
            <span className="text-sm font-medium">Customer Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border px-4 py-3 bg-white"
              placeholder="Full name"
              autoComplete="name"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Phone</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border px-4 py-3 bg-white"
              placeholder="Phone number"
              autoComplete="tel"
              inputMode="tel"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Email (optional)</span>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border px-4 py-3 bg-white"
              placeholder="email@example.com"
              autoComplete="email"
              inputMode="email"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Event Date</span>
            <input
              type="date"
              value={eventDate}
              min={minDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="mt-1 w-full rounded-xl border px-4 py-3 bg-white"
              required
            />
          </label>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full py-4 text-base disabled:opacity-60"
          >
            {submitting ? "Starting..." : "Start Scanning"}
          </button>
        </form>
      </div>
    </div>
  );
}
