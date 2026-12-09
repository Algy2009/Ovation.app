"use client";

import { useCallback, useEffect, useState } from "react";
import { ScanLine, CheckCircle2, AlertCircle, Crown } from "lucide-react";

function formatTime(iso) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function AdminCheckinPage() {
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRecent = useCallback(async () => {
    try {
      const res = await fetch("/api/orders/checkin");
      if (res.ok) {
        const data = await res.json();
        setRecent(Array.isArray(data.items) ? data.items : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  async function handleScan(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setError("");
    setResult(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Gagal memproses check-in.");
      }
      setResult(data);
      setCode("");
      await loadRecent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="border-b border-line pb-6">
        <h1 className="flex items-center gap-2.5 font-display text-3xl tracking-tight text-paper">
          <ScanLine size={24} className="text-gold-text" />
          Scan & Check-in Tiket
        </h1>
        <p className="mt-1.5 text-sm text-silver-dim">
          Masukkan atau scan kode QR / kode booking (OVT-...) atau Order ID (ord_...) untuk memvalidasi kedatangan penonton.
        </p>
      </div>

      <form onSubmit={handleScan} className="mt-6 rounded-xl border border-line bg-panel p-6">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-paper">Kode Tiket / Payload QR</span>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Contoh: OVT-D9J8T4Q atau ord_d9j8t4q"
              autoFocus
              className="tabular-nums flex-1 rounded-lg border border-line bg-ink px-4 py-2.5 font-mono text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !code.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <ScanLine size={16} />
              {submitting ? "Memeriksa…" : "Validasi & Check-in"}
            </button>
          </div>
        </label>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red/40 bg-red/10 px-4 py-3 text-sm text-red">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="mt-4 rounded-xl border border-gold/50 bg-gold/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-semibold text-gold-text">
                <CheckCircle2 size={17} /> Check-in Berhasil — Status: CHECKED IN
              </p>
              {result.order?.isVipMember && (
                <span className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-gold-text">
                  <Crown size={11} /> VIP FAST-TRACK
                </span>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <p className="text-silver">
                Pemesan: <span className="font-medium text-paper">{result.order?.buyerName}</span>
              </p>
              <p className="text-silver">
                Konser: <span className="font-medium text-paper">{result.event?.name ?? "—"}</span>
              </p>
              <p className="tabular-nums text-silver">
                Tiket:{" "}
                <span className="font-medium text-paper">
                  {result.category?.name ?? "—"} × {result.order?.qty}
                  {result.seats?.length > 0 ? ` (${result.seats.join(", ")})` : ""}
                </span>
              </p>
              <p className="tabular-nums text-silver">
                Kode: <span className="font-mono font-semibold text-paper">{result.order?.ticketCode}</span>
              </p>
            </div>
          </div>
        )}
      </form>

      <h2 className="mt-10 font-display text-lg tracking-tight text-paper">Riwayat Check-in Terbaru</h2>
      <div className="mt-4 overflow-hidden rounded-xl border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-panel-raised text-left text-xs uppercase tracking-wide text-silver-dim">
                <th className="px-4 py-3 font-medium">Kode Tiket</th>
                <th className="px-4 py-3 font-medium">Penonton</th>
                <th className="px-4 py-3 font-medium">Konser & Kategori</th>
                <th className="px-4 py-3 font-medium">Waktu Check-in</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-silver-dim">Memuat data…</td>
                </tr>
              )}
              {!loading && recent.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-silver-dim">
                    Belum ada tiket yang check-in.
                  </td>
                </tr>
              )}
              {!loading &&
                recent.map((r) => (
                  <tr key={r.id} className="hover:bg-panel-raised/60">
                    <td className="tabular-nums px-4 py-3 font-mono text-xs font-semibold text-gold-text">
                      {r.ticketCode}
                      {r.isVipMember && (
                        <span className="ml-2 rounded bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold">VIP</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-paper">{r.buyerName}</p>
                      <p className="text-xs text-silver-dim">{r.buyerEmail}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-paper">{r.eventName}</p>
                      <p className="tabular-nums text-xs text-silver-dim">
                        {r.categoryName} × {r.qty}
                        {r.seats?.length > 0 ? ` (${r.seats.join(", ")})` : ""}
                      </p>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-xs text-silver-dim">
                      {formatTime(r.checkedInAt)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
