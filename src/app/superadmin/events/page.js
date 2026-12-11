"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDate, formatIDR } from "@/lib/format";
import EventPoster from "@/components/EventPoster";
import {
  CheckSquare,
  Check,
  X,
  Eye,
  MapPin,
  CalendarDays,
  Users,
  Clock,
  Tag,
} from "lucide-react";

const TABS = [
  { key: "pending_approval", label: "Menunggu Persetujuan" },
  { key: "all", label: "Semua Event" },
  { key: "published", label: "Tayang" },
  { key: "rejected", label: "Ditolak" },
  { key: "draft", label: "Draf" },
];

const STATUS_META = {
  draft: { label: "Draf", cls: "bg-panel-raised text-silver-dim" },
  pending_approval: { label: "Menunggu Persetujuan", cls: "border border-gold/40 bg-gold/15 text-gold-text" },
  published: { label: "Tayang", cls: "border border-gold/40 bg-gold/15 text-gold-text" },
  rejected: { label: "Ditolak", cls: "border border-red/40 bg-red/10 text-red" },
  cancelled: { label: "Gagal Tayang", cls: "border border-red/40 bg-red/10 text-red" },
};

export default function SuperAdminEventsApprovalPage() {
  const [items, setItems] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("pending_approval");

  const [previewEvent, setPreviewEvent] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/superadmin/events");
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data.items) ? data.items : []);
        setPendingCount(Number(data.pendingCount ?? 0));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const filtered = useMemo(() => {
    if (tab === "all") return items;
    return items.filter((e) => e.status === tab);
  }, [items, tab]);

  async function confirmApprove() {
    if (!approveTarget) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/superadmin/events/${approveTarget.id}/approve`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menyetujui event.");
      setNotice(`Event "${approveTarget.name}" telah disetujui dan resmi tayang ke customer.`);
      setApproveTarget(null);
      setPreviewEvent(null);
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmReject(e) {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/superadmin/events/${rejectTarget.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rejectionReason: rejectReason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menolak event.");
      setNotice(`Event "${rejectTarget.name}" ditolak dengan catatan untuk Admin/EO.`);
      setRejectTarget(null);
      setRejectReason("");
      setPreviewEvent(null);
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-3xl tracking-tight text-paper">
            <CheckSquare size={24} className="text-gold-text" />
            Persetujuan Event
          </h1>
          <p className="mt-1.5 text-sm text-silver-dim">
            Tinjau detail event, kategori tiket, dan harga sebelum disetujui untuk tayang ke halaman customer.
          </p>
        </div>
        <span className="tabular-nums rounded-full border border-gold/40 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-text">
          {pendingCount} Menunggu Persetujuan
        </span>
      </div>

      {notice && (
        <p className="mt-5 rounded-lg border border-gold/40 bg-gold/15 px-4 py-2.5 text-sm font-medium text-gold-text">
          {notice}
        </p>
      )}
      {error && (
        <p className="mt-5 rounded-lg border border-red/40 bg-red/10 px-4 py-2.5 text-sm text-red">
          {error}
        </p>
      )}

      {/* Filter Tabs */}
      <div className="mt-6 flex flex-wrap gap-1.5 rounded-xl border border-line bg-panel p-1.5 w-fit">
        {TABS.map((t) => {
          const count = t.key === "all" ? items.length : items.filter((e) => e.status === t.key).length;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                active ? "bg-gold/15 text-gold-text" : "text-silver-dim hover:text-paper"
              }`}
            >
              <span>{t.label}</span>
              <span className="tabular-nums opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Event List */}
      <div className="mt-6 space-y-4">
        {loading && (
          <p className="rounded-xl border border-line bg-panel py-12 text-center text-sm text-silver-dim">
            Memuat daftar event…
          </p>
        )}

        {!loading && filtered.length === 0 && (
          <p className="rounded-xl border border-dashed border-line bg-panel py-12 text-center text-sm text-silver-dim">
            Tidak ada event pada tab ini.
          </p>
        )}

        {!loading &&
          filtered.map((ev) => {
            const meta = STATUS_META[ev.status] || STATUS_META.draft;
            return (
              <div
                key={ev.id}
                className="flex flex-col gap-5 rounded-xl border border-line bg-panel p-5 lg:flex-row lg:items-start"
              >
                <EventPoster
                  event={ev}
                  className="h-32 w-full shrink-0 overflow-hidden rounded-lg border border-line lg:w-44"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.cls}`}>
                      {meta.label}
                    </span>
                    <span className="text-xs text-silver-dim">Promotor: {ev.creatorName}</span>
                  </div>

                  <h2 className="mt-2 font-display text-xl tracking-tight text-paper">{ev.name}</h2>

                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-silver-dim">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} /> {ev.venue}, {ev.city}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1">
                      <CalendarDays size={13} /> {formatDate(ev.date)}
                      {ev.time ? `, ${ev.time}` : ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Tag size={13} /> {ev.genre}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1">
                      <Users size={13} /> Maks. {ev.purchaseLimit} tiket/transaksi
                    </span>
                    {ev.highDemand && (
                      <span className="inline-flex items-center gap-1 text-gold-text">
                        <Clock size={13} /> Antrian virtual aktif
                      </span>
                    )}
                  </div>

                  {/* Categories preview */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ev.categories.length === 0 ? (
                      <span className="text-xs text-red">Belum ada kategori tiket</span>
                    ) : (
                      ev.categories.map((c) => (
                        <span
                          key={c.id}
                          className="tabular-nums rounded-md border border-line bg-ink px-2.5 py-1 text-xs text-silver"
                        >
                          <strong className="text-paper">{c.name}</strong> · {formatIDR(c.price)} (kuota{" "}
                          {c.quota.toLocaleString("id-ID")})
                        </span>
                      ))
                    )}
                  </div>

                  {ev.status === "rejected" && ev.rejectionReason && (
                    <p className="mt-3 rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-xs text-red">
                      Alasan penolakan: {ev.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col">
                  <button
                    type="button"
                    onClick={() => setPreviewEvent(ev)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-ink px-3.5 py-2 text-xs font-medium text-paper hover:border-gold/50"
                  >
                    <Eye size={14} /> Pratinjau Lengkap
                  </button>
                  {ev.status === "pending_approval" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setApproveTarget(ev)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-xs font-semibold text-on-gold hover:opacity-90"
                      >
                        <Check size={14} /> Setujui & Tayangkan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(ev);
                          setRejectReason("");
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red/40 px-3.5 py-2 text-xs font-medium text-red hover:bg-red/10"
                      >
                        <X size={14} /> Tolak Event
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
      </div>

      {/* Full Preview Modal */}
      {previewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-panel p-6">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-gold-text">
                  Pratinjau Lengkap Event
                </p>
                <h2 className="mt-1 font-display text-2xl text-paper">{previewEvent.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="rounded-lg border border-line p-1.5 text-silver-dim hover:text-paper"
              >
                <X size={16} />
              </button>
            </div>

            <EventPoster
              event={previewEvent}
              className="mt-4 aspect-[16/9] w-full overflow-hidden rounded-lg border border-line"
            />

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-line bg-ink p-4 text-xs sm:grid-cols-2">
              <p className="text-silver">
                Promotor: <span className="font-medium text-paper">{previewEvent.creatorName}</span>
              </p>
              <p className="text-silver">
                Genre: <span className="font-medium text-paper">{previewEvent.genre}</span>
              </p>
              <p className="text-silver">
                Lokasi: <span className="font-medium text-paper">{previewEvent.venue}, {previewEvent.city}</span>
              </p>
              <p className="tabular-nums text-silver">
                Jadwal:{" "}
                <span className="font-medium text-paper">
                  {formatDate(previewEvent.date)}{previewEvent.time ? `, ${previewEvent.time}` : ""}
                </span>
              </p>
              <p className="tabular-nums text-silver">
                Batas beli: <span className="font-medium text-paper">{previewEvent.purchaseLimit} tiket/transaksi</span>
              </p>
              <p className="text-silver">
                Antrian virtual: <span className="font-medium text-paper">{previewEvent.highDemand ? "Aktif" : "Nonaktif"}</span>
              </p>
            </div>

            {previewEvent.description && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-silver-dim">Deskripsi</p>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-silver">
                  {previewEvent.description}
                </p>
              </div>
            )}

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-silver-dim">
                Daftar Kategori Tiket ({previewEvent.categories.length})
              </p>
              <div className="mt-2 divide-y divide-line rounded-xl border border-line bg-ink">
                {previewEvent.categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="font-medium text-paper">{c.name}</span>
                    <span className="tabular-nums text-silver">
                      {formatIDR(c.price)} · kuota {c.quota.toLocaleString("id-ID")}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {previewEvent.status === "pending_approval" && (
              <div className="mt-6 flex justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setRejectTarget(previewEvent);
                    setRejectReason("");
                  }}
                  className="rounded-lg border border-red/40 px-4 py-2 text-sm font-medium text-red hover:bg-red/10"
                >
                  Tolak Event
                </button>
                <button
                  type="button"
                  onClick={() => setApproveTarget(previewEvent)}
                  className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold hover:opacity-90"
                >
                  Setujui & Tayangkan
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Approve Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-line bg-panel p-6">
            <h3 className="font-display text-lg text-paper">Setujui & Tayangkan Event?</h3>
            <p className="mt-2 text-sm text-silver">
              Event <strong className="text-paper">{approveTarget.name}</strong> akan langsung tampil di katalog publik dan dapat dibeli oleh customer.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setApproveTarget(null)}
                className="rounded-lg border border-line px-4 py-2 text-sm text-silver hover:text-paper"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmApprove}
                className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Menyetujui…" : "Ya, Setujui & Tayangkan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={confirmReject} className="w-full max-w-md rounded-xl border border-line bg-panel p-6">
            <h3 className="font-display text-lg text-red">Tolak Event</h3>
            <p className="mt-1.5 text-sm text-silver">
              Berikan alasan penolakan untuk <strong className="text-paper">{rejectTarget.name}</strong> agar Admin/EO dapat merevisi dan mengajukan ulang.
            </p>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Poster buram, jadwal venue belum lengkap, atau harga kategori perlu disesuaikan."
              className="mt-4 w-full rounded-lg border border-line bg-ink px-3.5 py-2.5 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setRejectTarget(null)}
                className="rounded-lg border border-line px-4 py-2 text-sm text-silver hover:text-paper"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy || !rejectReason.trim()}
                className="rounded-lg bg-red px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Mengirim…" : "Konfirmasi Tolak"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
