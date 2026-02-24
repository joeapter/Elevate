"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import { showroomOrderReference } from "@/lib/showroom/utils";
import type { ShowroomSessionPayload } from "@/lib/showroom/types";

function formatDate(dateLike: string) {
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return dateLike;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ShowroomReviewClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";
  const [token, setToken] = useState(tokenFromUrl);
  const [session, setSession] = useState<ShowroomSessionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const orderRef = useMemo(() => (session ? showroomOrderReference(session.id) : ""), [session]);

  useEffect(() => {
    const urlToken = tokenFromUrl.trim();
    if (urlToken) {
      setToken(urlToken);
      try {
        sessionStorage.setItem("showroom_token", urlToken);
      } catch {
        // ignore
      }
      return;
    }
    try {
      const stored = sessionStorage.getItem("showroom_token") || "";
      if (stored) {
        setToken(stored);
        router.replace(`${pathname}?token=${encodeURIComponent(stored)}`);
      }
    } catch {
      // ignore
    }
  }, [pathname, router, tokenFromUrl]);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    void loadSession(token);
  }, [token]);

  async function loadSession(sessionToken: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/showroom/session?token=${encodeURIComponent(sessionToken)}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.detail || data?.error || "Session not found");
        setSession(null);
        return;
      }
      setSession(data.session as ShowroomSessionPayload);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load session");
    } finally {
      setLoading(false);
    }
  }

  async function setLineQty(itemId: string, qty: number) {
    if (!token || !session || session.status !== "draft") return;
    setBusyItemId(itemId);
    try {
      const res = await fetch("/api/showroom/line", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, itemId, qty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.detail || data?.error || "Could not update item");
        return;
      }
      setSession(data.session as ShowroomSessionPayload);
    } catch (error) {
      console.error(error);
      toast.error("Network error while updating item");
    } finally {
      setBusyItemId(null);
    }
  }

  async function submitOrder() {
    if (!token || !session || session.status !== "draft") return;
    if (!session.items.length) {
      toast.error("Add at least one item before submitting");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/showroom/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.detail || data?.error || "Submit failed");
        return;
      }
      if (data?.session) {
        setSession(data.session as ShowroomSessionPayload);
      }
      router.push(`/showroom/success?token=${encodeURIComponent(token)}`);
    } catch (error) {
      console.error(error);
      toast.error("Network error while submitting");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
      <Toaster position="top-center" />

      <div className="card-soft flex items-center justify-between gap-3">
        <div>
          <div className="eyebrow mb-1">Showroom Review</div>
          <h1 className="text-2xl font-serif">Review Order</h1>
          {session && (
            <p className="text-sm opacity-75 mt-1">
              {session.customer_name} • {formatDate(session.event_date)} • Ref {orderRef}
            </p>
          )}
        </div>
        <Link href={token ? `/showroom/scan?token=${encodeURIComponent(token)}` : "/showroom/start"} className="btn-outline text-sm">
          Back to Scan
        </Link>
      </div>

      {!token && (
        <div className="rounded-xl border bg-white p-4">
          <p className="mb-3">No showroom session token found.</p>
          <Link href="/showroom/start" className="btn-primary">Start New Session</Link>
        </div>
      )}

      {loading && token && <div className="rounded-xl border bg-white p-4">Loading order...</div>}

      {!loading && session && (
        <>
          <div className="rounded-2xl border bg-white p-4 space-y-2">
            <div className="text-sm"><strong>Customer:</strong> {session.customer_name}</div>
            <div className="text-sm"><strong>Phone:</strong> {session.customer_phone}</div>
            {session.customer_email && <div className="text-sm"><strong>Email:</strong> {session.customer_email}</div>}
            <div className="text-sm"><strong>Event Date:</strong> {formatDate(session.event_date)}</div>
            <div className="text-sm"><strong>Status:</strong> {session.status}</div>
          </div>

          <div className="space-y-3">
            {session.items.length === 0 && (
              <div className="rounded-2xl border bg-white p-5 text-sm opacity-75">
                No items yet. Return to scan and add items.
              </div>
            )}

            {session.items.map((item) => (
              <div key={item.id} className="rounded-2xl border bg-white p-4 flex gap-3 items-center">
                <img
                  src={item.image_url || "/placeholder.jpg"}
                  alt={item.item_name || item.item_code}
                  className="h-16 w-16 rounded-xl object-cover border bg-ivory"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-medium leading-tight">{item.item_name || item.item_code}</div>
                  <div className="text-xs opacity-70">{item.item_code}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    className="h-10 w-10 rounded-xl border"
                    disabled={session.status !== "draft" || busyItemId === item.item_id}
                    onClick={() => void setLineQty(item.item_id, Math.max(0, item.qty - 1))}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={item.qty}
                    disabled={session.status !== "draft" || busyItemId === item.item_id}
                    onChange={(e) => {
                      const next = Math.max(0, Number(e.target.value) || 0);
                      setSession((prev) => {
                        if (!prev) return prev;
                        return {
                          ...prev,
                          items: prev.items.map((x) => (x.item_id === item.item_id ? { ...x, qty: next } : x)),
                        };
                      });
                    }}
                    onBlur={(e) => void setLineQty(item.item_id, Math.max(0, Number(e.target.value) || 0))}
                    className="w-16 rounded-xl border px-2 py-2 text-center"
                  />
                  <button
                    className="h-10 w-10 rounded-xl border"
                    disabled={session.status !== "draft" || busyItemId === item.item_id}
                    onClick={() => void setLineQty(item.item_id, item.qty + 1)}
                  >
                    +
                  </button>
                  <button
                    className="btn-outline px-3 py-2 text-sm"
                    disabled={session.status !== "draft" || busyItemId === item.item_id}
                    onClick={() => void setLineQty(item.item_id, 0)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border bg-white p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm opacity-70">Items</div>
              <div className="text-xl font-semibold">{session.total_units} units</div>
            </div>
            {session.status === "draft" ? (
              <button
                onClick={() => void submitOrder()}
                disabled={submitting || session.items.length === 0}
                className="btn-primary min-w-40 justify-center"
              >
                {submitting ? "Submitting..." : "Submit Order"}
              </button>
            ) : (
              <Link href={`/showroom/success?token=${encodeURIComponent(token)}`} className="btn-primary min-w-40 justify-center">
                View Confirmation
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
