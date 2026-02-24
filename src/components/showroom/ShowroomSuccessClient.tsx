"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { ShowroomSessionPayload } from "@/lib/showroom/types";
import { formatDateLabel, showroomOrderReference } from "@/lib/showroom/utils";

export default function ShowroomSuccessClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";
  const [token, setToken] = useState(tokenFromUrl);
  const [session, setSession] = useState<ShowroomSessionPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const ref = useMemo(() => (session ? showroomOrderReference(session.id) : ""), [session]);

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
    void (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/showroom/session?token=${encodeURIComponent(token)}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.session) {
          setSession(data.session as ShowroomSessionPayload);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  return (
    <div className="max-w-xl mx-auto px-4 py-10">
      <div className="card-soft text-center space-y-4">
        <div className="text-sm uppercase tracking-[.18em] text-green-700">Submitted</div>
        <h1 className="text-3xl font-serif">Showroom Order Received</h1>
        {loading && <p className="text-sm opacity-70">Loading confirmation...</p>}
        {session && (
          <>
            <p className="text-lg">
              Reference: <strong>{ref}</strong>
            </p>
            <p className="text-sm opacity-80">
              Event date: {formatDateLabel(session.event_date)}
            </p>
            <p className="text-sm opacity-80">
              {session.total_units} units across {session.item_count} items
            </p>
          </>
        )}
        {!session && !loading && (
          <p className="text-sm opacity-80">If you refreshed and lost the token, ask the admin to look up the order.</p>
        )}
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
          <Link href="/showroom/start" className="btn-primary">Start New Session</Link>
          {token && <Link href={`/showroom/review?token=${encodeURIComponent(token)}`} className="btn-outline">View Order</Link>}
        </div>
      </div>
    </div>
  );
}
