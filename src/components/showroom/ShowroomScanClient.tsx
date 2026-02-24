"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Toaster, toast } from "react-hot-toast";

type SessionSummary = {
  id: string;
  token: string;
  status: string;
  event_date: string;
  customer_name: string;
  item_count: number;
  total_units: number;
};

type AvailabilityItem = {
  id: string;
  name: string;
  code: string;
  imageUrl: string | null;
  totalQty: number;
  reservedQty: number;
  availableQty: number;
  eventDate: string;
};

type BarcodeDetectorResultLike = { rawValue?: string };
type BarcodeDetectorLike = { detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResultLike[]> };
type ScannerControlsLike = { stop?: () => void };

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

function formatDateLabel(dateLike: string) {
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return dateLike;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ShowroomScanClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";
  const [token, setToken] = useState(tokenFromUrl);
  const [session, setSession] = useState<SessionSummary | null>(null);
  const [cameraState, setCameraState] = useState<
    "idle" | "starting" | "running" | "stopped" | "permission_denied" | "error"
  >("idle");
  const [cameraMessage, setCameraMessage] = useState<string>("");
  const [manualCode, setManualCode] = useState("");
  const [pendingItem, setPendingItem] = useState<AvailabilityItem | null>(null);
  const [pendingQty, setPendingQty] = useState(1);
  const [working, setWorking] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeLoopRef = useRef<number | null>(null);
  const nativeDetectorRef = useRef<BarcodeDetectorLike | null>(null);
  const zxingControlsRef = useRef<ScannerControlsLike | null>(null);
  const zxingReaderRef = useRef<unknown>(null);
  const detectBusyRef = useRef(false);
  const mountedRef = useRef(true);
  const lastScanRef = useRef<{ code: string; at: number } | null>(null);

  const canScan = useMemo(() => Boolean(token && session?.status === "draft"), [token, session?.status]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopScanner();
    };
  }, []);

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
    if (!token) return;
    void loadSession(token);
  }, [token]);

  useEffect(() => {
    if (canScan && !pendingItem && cameraState === "idle") {
      void startScanner();
    }
  }, [canScan, pendingItem, cameraState]);

  async function loadSession(sessionToken: string) {
    try {
      const res = await fetch(`/api/showroom/session?token=${encodeURIComponent(sessionToken)}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSession(null);
        toast.error(data?.detail || data?.error || "Session not found");
        return;
      }
      const s = data.session;
      setSession({
        id: s.id,
        token: s.token,
        status: s.status,
        event_date: s.event_date,
        customer_name: s.customer_name,
        item_count: Number(s.item_count || 0),
        total_units: Number(s.total_units || 0),
      });
      if (s.status !== "draft") {
        stopScanner();
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to load session");
    }
  }

  function shouldIgnoreDuplicate(code: string) {
    const now = Date.now();
    const last = lastScanRef.current;
    if (last && last.code === code && now - last.at < 1400) return true;
    lastScanRef.current = { code, at: now };
    return false;
  }

  function cleanupMedia() {
    if (nativeLoopRef.current) {
      cancelAnimationFrame(nativeLoopRef.current);
      nativeLoopRef.current = null;
    }
    try {
      zxingControlsRef.current?.stop?.();
    } catch {
      // ignore
    }
    try {
      const reader = zxingReaderRef.current;
      if (
        reader &&
        typeof reader === "object" &&
        "reset" in reader &&
        typeof (reader as { reset?: unknown }).reset === "function"
      ) {
        (reader as { reset: () => void }).reset();
      }
    } catch {
      // ignore
    }
    zxingControlsRef.current = null;
    zxingReaderRef.current = null;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        // ignore
      }
      video.srcObject = null;
    }
  }

  function stopScanner() {
    cleanupMedia();
    setCameraState((prev) => (prev === "permission_denied" || prev === "error" ? prev : "stopped"));
    setCameraMessage((msg) => msg || "Camera stopped.");
  }

  async function startNativeScanner() {
    const video = videoRef.current;
    if (!video || !window.BarcodeDetector) return false;

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
      },
      audio: false,
    });

    streamRef.current = stream;
    video.srcObject = stream;
    video.setAttribute("playsinline", "true");
    await video.play();

    nativeDetectorRef.current = new window.BarcodeDetector({
      formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"],
    });

    const loop = async () => {
      if (!mountedRef.current) return;
      if (detectBusyRef.current || pendingItem || working) {
        nativeLoopRef.current = requestAnimationFrame(loop);
        return;
      }

      const v = videoRef.current;
      if (!v || v.readyState < 2 || !nativeDetectorRef.current) {
        nativeLoopRef.current = requestAnimationFrame(loop);
        return;
      }

      detectBusyRef.current = true;
      try {
        const results = await nativeDetectorRef.current.detect(v);
        const raw = results.find((r) => typeof r.rawValue === "string" && r.rawValue.trim())?.rawValue?.trim();
        if (raw) {
          void onCodeDetected(raw);
        }
      } catch {
        // ignore per-frame detect errors
      } finally {
        detectBusyRef.current = false;
        nativeLoopRef.current = requestAnimationFrame(loop);
      }
    };

    nativeLoopRef.current = requestAnimationFrame(loop);
    return true;
  }

  async function startZxingScanner() {
    const video = videoRef.current;
    if (!video) throw new Error("Missing video element");

    const mod = await import("@zxing/browser");
    const reader = new mod.BrowserMultiFormatReader();
    zxingReaderRef.current = reader;

    const controls = await reader.decodeFromVideoDevice(undefined, video, (result) => {
      if (!result) return;
      const code = result.getText?.()?.trim();
      if (code) {
        void onCodeDetected(code);
      }
    });

    zxingControlsRef.current = controls;
  }

  async function startScanner() {
    if (!canScan || pendingItem || working) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("error");
      setCameraMessage("Camera scanning is not supported in this browser. Use manual code entry.");
      return;
    }

    cleanupMedia();
    setCameraState("starting");
    setCameraMessage("Starting camera...");

    try {
      setCameraState("running");
      setCameraMessage(window.BarcodeDetector ? "Camera running (native scanner)." : "Camera running.");
      const startedNative = window.BarcodeDetector ? await startNativeScanner() : false;
      if (!startedNative) {
        await startZxingScanner();
        setCameraMessage("Camera running (fallback scanner).");
      }
    } catch (error: unknown) {
      console.error(error);
      cleanupMedia();
      const name =
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        typeof (error as { name?: unknown }).name === "string"
          ? ((error as { name: string }).name || "")
          : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraState("permission_denied");
        setCameraMessage("Camera permission denied. You can still enter item code manually.");
      } else {
        setCameraState("error");
        setCameraMessage("Could not start camera. Use manual code entry.");
      }
    }
  }

  async function onCodeDetected(code: string) {
    if (!token || !session || pendingItem || working) return;
    const normalized = code.trim();
    if (!normalized || shouldIgnoreDuplicate(normalized)) return;

    stopScanner();
    setWorking(true);
    try {
      const res = await fetch(
        `/api/showroom/item?code=${encodeURIComponent(normalized)}&token=${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const codeMsg = data?.error || "Lookup failed";
        if (codeMsg === "UNAVAILABLE" || codeMsg === "INSUFFICIENT_QTY") {
          toast.error("Unavailable");
        } else if (codeMsg === "ITEM_NOT_FOUND") {
          toast.error("Item not found");
        } else {
          toast.error(data?.detail || codeMsg);
        }
        if (mountedRef.current && canScan) {
          setTimeout(() => {
            if (mountedRef.current) void startScanner();
          }, 500);
        }
        return;
      }

      const item = data.item;
      if (!item || Number(item.availableQty || 0) <= 0) {
        toast.error("Unavailable");
        if (mountedRef.current && canScan) {
          setTimeout(() => {
            if (mountedRef.current) void startScanner();
          }, 500);
        }
        return;
      }

      setPendingItem({
        id: item.id,
        name: item.name,
        code: item.code,
        imageUrl: item.imageUrl ?? null,
        totalQty: Number(item.totalQty || 0),
        reservedQty: Number(item.reservedQty || 0),
        availableQty: Number(item.availableQty || 0),
        eventDate: item.eventDate,
      });
      setPendingQty(1);
      toast.success(`Scanned: ${item.name || item.code}`);
    } catch (error) {
      console.error(error);
      toast.error("Scan lookup failed");
      if (mountedRef.current && canScan) {
        setTimeout(() => {
          if (mountedRef.current) void startScanner();
        }, 500);
      }
    } finally {
      setWorking(false);
    }
  }

  async function lookupManualCode() {
    const code = manualCode.trim();
    if (!code) return;
    await onCodeDetected(code);
    setManualCode("");
  }

  async function addPendingItem() {
    if (!token || !pendingItem) return;
    const qty = Math.max(1, Math.min(Number(pendingQty || 1), pendingItem.availableQty));
    setWorking(true);
    try {
      const res = await fetch("/api/showroom/add", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, code: pendingItem.code, qty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.detail || data?.error || "Could not add item");
        return;
      }
      toast.success("Added to showroom order");
      setPendingItem(null);
      setPendingQty(1);
      if (data?.session) {
        setSession({
          id: data.session.id,
          token: data.session.token,
          status: data.session.status,
          event_date: data.session.event_date,
          customer_name: data.session.customer_name,
          item_count: Number(data.session.item_count || 0),
          total_units: Number(data.session.total_units || 0),
        });
      } else {
        void loadSession(token);
      }
      if (mountedRef.current && canScan) {
        setTimeout(() => {
          if (mountedRef.current) void startScanner();
        }, 300);
      }
    } catch (error) {
      console.error(error);
      toast.error("Network error while adding item");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
      <Toaster position="top-center" />

      <div className="card-soft">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="eyebrow mb-1">Showroom Scan</div>
            <h1 className="text-2xl font-serif">Scan Items</h1>
            {session ? (
              <p className="text-sm opacity-75 mt-1">
                {session.customer_name} • {formatDateLabel(session.event_date)} • {session.total_units} units
              </p>
            ) : token ? (
              <p className="text-sm opacity-75 mt-1">Loading session...</p>
            ) : (
              <p className="text-sm opacity-75 mt-1">Missing token.</p>
            )}
          </div>
          <Link href={token ? `/showroom/review?token=${encodeURIComponent(token)}` : "/showroom/start"} className="btn-outline text-sm">
            Review Order
          </Link>
        </div>
      </div>

      {!token && (
        <div className="rounded-xl border bg-white p-4">
          <p className="mb-3">No showroom session token found.</p>
          <Link href="/showroom/start" className="btn-primary">Start New Session</Link>
        </div>
      )}

      {token && (
        <>
          <div className="rounded-2xl overflow-hidden border bg-black/95 text-white">
            <div className="aspect-[3/4] sm:aspect-video relative flex items-center justify-center">
              <video ref={videoRef} className="h-full w-full object-cover" muted playsInline autoPlay />
              {cameraState !== "running" && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center bg-black/55">
                  <div className="space-y-3 max-w-sm">
                    <p className="text-sm opacity-90">{cameraMessage || "Camera is not running."}</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button onClick={() => void startScanner()} className="btn-primary" disabled={!canScan || working}>
                        Start Camera
                      </button>
                      <button onClick={stopScanner} className="btn-outline border-white text-white hover:bg-white hover:text-black">
                        Stop Camera
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {cameraState === "running" && !pendingItem && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-48 w-72 max-w-[80%] rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]" />
                </div>
              )}
            </div>
            <div className="p-3 flex gap-2">
              <button onClick={() => void startScanner()} className="btn-primary flex-1" disabled={!canScan || working || pendingItem !== null}>
                Start
              </button>
              <button onClick={stopScanner} className="btn-outline flex-1 border-white text-white hover:bg-white hover:text-black">
                Stop
              </button>
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-4 space-y-3">
            <div className="text-sm font-medium">Manual code entry</div>
            <div className="flex gap-2">
              <input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void lookupManualCode();
                  }
                }}
                className="flex-1 rounded-xl border px-4 py-3"
                placeholder="Enter barcode / code"
                inputMode="numeric"
              />
              <button onClick={() => void lookupManualCode()} className="btn-primary px-5" disabled={!token || working}>
                Check
              </button>
            </div>
            <p className="text-xs opacity-70">
              iPhone Safari and Android Chrome require HTTPS for camera access (except localhost).
            </p>
          </div>

          {pendingItem && (
            <div className="rounded-2xl border bg-white p-4 space-y-4 shadow-sm">
              <div className="flex gap-3">
                <img
                  src={pendingItem.imageUrl || "/placeholder.jpg"}
                  alt={pendingItem.name}
                  className="h-20 w-20 rounded-xl object-cover border bg-ivory"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-lg leading-tight">{pendingItem.name || pendingItem.code}</div>
                  <div className="text-sm opacity-70">Code: {pendingItem.code}</div>
                  <div className="text-sm mt-1">Available: {pendingItem.availableQty}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">Qty</label>
                <button
                  type="button"
                  className="h-10 w-10 rounded-xl border"
                  onClick={() => setPendingQty((v) => Math.max(1, v - 1))}
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={pendingItem.availableQty}
                  value={pendingQty}
                  onChange={(e) => setPendingQty(Math.max(1, Math.min(pendingItem.availableQty, Number(e.target.value) || 1)))}
                  className="w-20 rounded-xl border px-3 py-2 text-center"
                />
                <button
                  type="button"
                  className="h-10 w-10 rounded-xl border"
                  onClick={() => setPendingQty((v) => Math.min(pendingItem.availableQty, v + 1))}
                >
                  +
                </button>
              </div>

              <div className="flex gap-2">
                <button onClick={() => void addPendingItem()} className="btn-primary flex-1" disabled={working}>
                  {working ? "Adding..." : "Add to Order"}
                </button>
                <button
                  onClick={() => {
                    setPendingItem(null);
                    setPendingQty(1);
                    if (canScan) void startScanner();
                  }}
                  className="btn-outline flex-1"
                  disabled={working}
                >
                  Back to Scan
                </button>
              </div>
            </div>
          )}

          <div className="sticky bottom-3">
            <Link
              href={`/showroom/review?token=${encodeURIComponent(token)}`}
              className="btn-primary w-full justify-center shadow-lg"
            >
              Review Order {session ? `(${session.total_units})` : ""}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
