"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useData } from "@/lib/store";
import { formatDate, formatIDR } from "@/lib/format";
import { GENRES } from "@/lib/data";
import QuotaBar from "@/components/QuotaBar";
import CategoryForm from "@/components/CategoryForm";
import EventPoster from "@/components/EventPoster";
import PosterField from "@/components/PosterField";
import { ArrowLeft, PlusCircle, Pencil, Trash2, X } from "lucide-react";

export default function EventDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { getEvent, updateEvent, deleteEvent, addCategory, updateCategory, deleteCategory, loading } = useData();

  const [addingCategory, setAddingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingEvent, setEditingEvent] = useState(false);
  const [cancellingEvent, setCancellingEvent] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  if (loading) return <p className="text-silver-dim">Memuat data…</p>;

  const event = getEvent(id);
  if (!event) {
    return (
      <div>
        <p className="text-silver-dim">Event tidak ditemukan.</p>
        <Link href="/admin/events" className="mt-2 inline-block text-sm text-gold">Kembali ke daftar event</Link>
      </div>
    );
  }

  const sold = event.categories.reduce((n, c) => n + c.sold, 0);
  const quota = event.categories.reduce((n, c) => n + c.quota, 0);
  const revenue = event.categories.reduce((n, c) => n + c.sold * c.price, 0);

  function startEdit() {
    setForm({ ...event });
    setEditingEvent(true);
  }

  async function saveEdit(e) {
    e.preventDefault();
    try {
      await updateEvent(event.id, { ...form, purchaseLimit: Number(form.purchaseLimit) || 1 });
      setEditingEvent(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteEvent() {
    if (confirm(`Hapus "${event.name}"? Tindakan ini tidak bisa dibatalkan.`)) {
      await deleteEvent(event.id);
      router.push("/admin/events");
    }
  }

  async function handleSubmitApproval() {
    setSubmittingApproval(true);
    try {
      const res = await fetch(`/api/events/${event.id}/submit-approval`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal mengajukan persetujuan.");
      window.location.reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmittingApproval(false);
    }
  }

  async function handleCancelConcert(e) {
    e.preventDefault();
    setCancelBusy(true);
    try {
      const res = await fetch(`/api/events/${event.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal membatalkan konser.");
      setCancellingEvent(false);
      alert(
        `Konser ditandai gagal tayang. ${data.affectedPaidOrders ?? 0} pesanan lunas otomatis di-refund penuh dan ${data.cancelledPendingOrders ?? 0} pesanan pending dibatalkan.`
      );
      window.location.reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <div>
      <Link href="/admin/events" className="flex items-center gap-1 text-sm text-silver-dim hover:text-silver">
        <ArrowLeft size={14} /> Event & tiket
      </Link>

      {editingEvent ? (
        <form onSubmit={saveEdit} className="mt-4 max-w-2xl space-y-5 rounded-lg border border-line bg-panel p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-paper">Edit event</h2>
            <button type="button" onClick={() => setEditingEvent(false)} className="text-silver-dim hover:text-paper">
              <X size={18} />
            </button>
          </div>

          <Field label="Nama event">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
          </Field>
          <PosterField value={form.poster || ""} onChange={(v) => setForm({ ...form, poster: v })} inputClass={inputClass} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Venue">
              <input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Kota">
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Tanggal">
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Jam">
              <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Genre">
              <select value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} className={inputClass}>
                {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Deskripsi">
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Batas pembelian per transaksi">
              <input type="number" min="1" value={form.purchaseLimit} onChange={(e) => setForm({ ...form, purchaseLimit: e.target.value })} className={inputClass} />
            </Field>
            <label className="flex items-center gap-2 self-end rounded-md border border-line px-3 py-2.5">
              <input type="checkbox" checked={!!form.highDemand} onChange={(e) => setForm({ ...form, highDemand: e.target.checked })} className="h-4 w-4 accent-[#E4A92C]" />
              <span className="text-sm text-silver">Aktifkan antrian virtual</span>
            </label>
          </div>
          <div className="flex gap-3">
            <button type="submit" className="rounded-md bg-gold px-5 py-2.5 text-sm font-medium text-on-gold hover:opacity-90">Simpan perubahan</button>
            <button type="button" onClick={() => setEditingEvent(false)} className="text-sm text-silver-dim hover:text-silver">Batal</button>
          </div>
          {error && <p className="text-sm text-red">{error}</p>}
        </form>
      ) : (
        <div className="mt-4 flex items-start gap-6">
          <EventPoster event={event} className="h-32 w-24 shrink-0 rounded-md border border-line" />

          <div className="flex-1">
            <div className="flex items-start justify-between gap-6">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-3xl tracking-tight text-paper">{event.name}</h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      event.status === "published"
                        ? "border border-gold/40 bg-gold/15 text-gold-text"
                        : event.status === "pending_approval"
                          ? "border border-gold/40 bg-gold/10 text-gold-text"
                          : event.status === "rejected" || event.status === "cancelled"
                            ? "border border-red/40 bg-red/10 text-red"
                            : "bg-panel-raised text-silver-dim"
                    }`}
                  >
                    {event.status === "published"
                      ? "Tayang"
                      : event.status === "pending_approval"
                        ? "Menunggu Persetujuan"
                        : event.status === "rejected"
                          ? "Ditolak"
                          : event.status === "cancelled"
                            ? "Gagal Tayang (Dibatalkan)"
                            : "Draf"}
                  </span>
                  {event.highDemand && (
                    <span className="rounded-full bg-red/15 px-2 py-0.5 text-[11px] text-red">Antrian virtual aktif</span>
                  )}
                </div>
                <p className="mt-1 text-sm text-silver-dim">
                  {event.venue}, {event.city} · {formatDate(event.date)}{event.time ? `, ${event.time}` : ""} · {event.genre}
                </p>
                <p className="mt-1 text-xs text-silver-dim">Batas pembelian: {event.purchaseLimit} tiket / transaksi</p>
                {event.status === "pending_approval" && (
                  <p className="mt-3 rounded-lg border border-gold/40 bg-gold/10 px-3.5 py-2.5 text-xs text-gold-text">
                    Event ini sedang ditinjau oleh Superadmin dan belum tampil di halaman customer.
                  </p>
                )}
                {event.status === "rejected" && (
                  <div className="mt-3 rounded-lg border border-red/40 bg-red/10 px-3.5 py-2.5 text-xs text-red">
                    <p className="font-semibold">Event ditolak oleh Superadmin</p>
                    <p className="mt-1">{event.rejectionReason || "Silakan perbaiki detail event lalu ajukan ulang."}</p>
                  </div>
                )}
                {event.status === "cancelled" && event.cancelReason && (
                  <p className="mt-2 rounded-md border border-red/30 bg-red/10 px-3 py-2 text-xs text-red">
                    Alasan pembatalan: {event.cancelReason}
                  </p>
                )}
                {event.description && <p className="mt-3 max-w-xl text-sm text-silver">{event.description}</p>}
              </div>

              <div className="flex shrink-0 flex-col items-end gap-2">
                <button onClick={startEdit} className="flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-sm text-silver hover:border-gold hover:text-gold-text">
                  <Pencil size={14} /> Edit
                </button>
                {(event.status === "draft" || event.status === "rejected") && (
                  <button
                    disabled={event.categories.length === 0 || submittingApproval}
                    title={
                      event.categories.length === 0
                        ? "Tambahkan minimal 1 kategori tiket terlebih dahulu sebelum mengajukan persetujuan."
                        : "Ajukan event ke Superadmin untuk ditinjau dan ditayangkan"
                    }
                    onClick={handleSubmitApproval}
                    className="rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {submittingApproval
                      ? "Mengajukan…"
                      : event.status === "rejected"
                        ? "Ajukan Ulang"
                        : "Ajukan Persetujuan Superadmin"}
                  </button>
                )}
                {event.status === "published" && (
                  <button
                    onClick={() => setCancellingEvent((v) => !v)}
                    className="rounded-md border border-red/40 px-3 py-2 text-xs font-medium text-red hover:bg-red/10"
                  >
                    Batalkan Konser (Gagal Tayang)
                  </button>
                )}
                <button onClick={handleDeleteEvent} className="flex items-center gap-1 text-xs text-silver-dim hover:text-red">
                  <Trash2 size={12} /> Hapus event
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {cancellingEvent && (
        <form onSubmit={handleCancelConcert} className="mt-6 rounded-xl border border-red/40 bg-panel p-5">
          <p className="text-sm font-semibold text-red">Konfirmasi Konser Gagal Tayang</p>
          <p className="mt-1 text-xs text-silver-dim">
            Semua pesanan lunas akan otomatis ditandai refund penuh dan seluruh pembeli mendapat notifikasi.
          </p>
          <textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            rows={2}
            placeholder="Alasan pembatalan, cth. Force majeure / masalah teknis venue"
            className={`${inputClass} mt-3`}
          />
          <div className="mt-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={cancelBusy}
              className="rounded-md bg-red px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {cancelBusy ? "Memproses…" : "Konfirmasi Batalkan Konser"}
            </button>
            <button
              type="button"
              onClick={() => setCancellingEvent(false)}
              className="text-xs text-silver-dim hover:text-paper"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="mt-8 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line">
        <div className="bg-panel px-5 py-4">
          <p className="text-sm text-silver-dim">Total kuota</p>
          <p className="mt-1 font-display text-2xl text-paper">{quota.toLocaleString("id-ID")}</p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-sm text-silver-dim">Tiket terjual</p>
          <p className="mt-1 font-display text-2xl text-paper">{sold.toLocaleString("id-ID")}</p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-sm text-silver-dim">Pendapatan</p>
          <p className="mt-1 font-display text-2xl text-paper">{formatIDR(revenue)}</p>
        </div>
      </div>

      <div className="mt-10 flex items-center justify-between">
        <h2 className="font-display text-xl tracking-tight text-paper">Kategori tiket</h2>
        {!addingCategory && (
          <button onClick={() => setAddingCategory(true)} className="flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm text-silver hover:border-gold hover:text-gold-text">
            <PlusCircle size={15} /> Tambah kategori
          </button>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {event.categories.length === 0 && !addingCategory && (
          <p className="rounded-lg border border-dashed border-line px-5 py-6 text-center text-sm text-silver-dim">
            Belum ada kategori tiket. Tambahkan minimal satu kategori sebelum event ditayangkan.
          </p>
        )}

        {event.categories.map((c) =>
          editingCategoryId === c.id ? (
            <CategoryForm
              key={c.id}
              initial={c}
              submitLabel="Simpan"
              onCancel={() => setEditingCategoryId(null)}
              onSubmit={async (patch) => {
                await updateCategory(event.id, c.id, patch);
                setEditingCategoryId(null);
              }}
            />
          ) : (
            <div key={c.id} className="flex items-center gap-6 rounded-md border border-line bg-panel px-4 py-3.5">
              <div className="w-40 shrink-0">
                <p className="text-sm font-medium text-paper">{c.name}</p>
                <p className="text-xs text-silver-dim">{formatIDR(c.price)}</p>
              </div>
              <QuotaBar sold={c.sold} quota={c.quota || 1} className="flex-1" />
              <div className="flex shrink-0 gap-1">
                <button onClick={() => setEditingCategoryId(c.id)} className="rounded p-2 text-silver-dim hover:bg-panel-raised hover:text-gold-text" aria-label={`Edit ${c.name}`}>
                  <Pencil size={14} />
                </button>
                <button
                  onClick={async () => {
                    if (c.sold > 0) { alert("Kategori dengan tiket terjual tidak bisa dihapus."); return; }
                    if (confirm(`Hapus kategori "${c.name}"?`)) {
                      try {
                        await deleteCategory(event.id, c.id);
                      } catch (err) {
                        alert(err.message);
                      }
                    }
                  }}
                  className="rounded p-2 text-silver-dim hover:bg-panel-raised hover:text-red"
                  aria-label={`Hapus ${c.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          )
        )}

        {addingCategory && (
          <CategoryForm
            submitLabel="Tambah"
            onCancel={() => setAddingCategory(false)}
            onSubmit={async (category) => {
              await addCategory(event.id, category);
              setAddingCategory(false);
            }}
          />
        )}
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-line bg-panel-raised px-3 py-2.5 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none";

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-silver">{label}</span>
      {children}
    </label>
  );
}
