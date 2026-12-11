"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate, formatIDR } from "@/lib/format";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  QrCode,
  RotateCcw,
} from "lucide-react";

const STATUS_LABEL = {
  paid: "Lunas (Settlement)",
  checked_in: "Sudah Check-in",
  pending: "Menunggu Pembayaran",
  expired: "Kedaluwarsa (Expire)",
  cancelled: "Dibatalkan",
  failed: "Gagal",
  refund_requested: "Refund Diajukan",
  refunded: "Refund Selesai",
  blocked: "Diblokir",
};

const STATUS_BADGE = {
  paid: "border border-gold/40 bg-gold/15 text-gold-text",
  checked_in: "border border-gold bg-gold text-on-gold",
  pending: "border border-gold/30 bg-gold/10 text-gold-text",
  expired: "bg-panel-raised text-silver-dim",
  cancelled: "bg-panel-raised text-silver-dim",
  failed: "border border-red/30 bg-red/10 text-red",
  refund_requested: "bg-panel-raised text-silver",
  refunded: "bg-panel-raised text-silver",
  blocked: "border border-red/30 bg-red/10 text-red",
};

function formatDateTime(iso) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function OrderHistoryView({ isSuperAdmin = false }) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [eventId, setEventId] = useState("all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState({
    items: [],
    summary: {
      totalOrders: 0,
      paidOrders: 0,
      paidTickets: 0,
      pendingOrders: 0,
      failedOrExpiredOrders: 0,
      totalRevenue: 0,
      totalAdminFees: 0,
    },
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
    events: [],
  });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [refundType, setRefundType] = useState("full");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundError, setRefundError] = useState("");

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        status,
        eventId,
      });
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/orders/history?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [page, status, eventId, search]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const hasActiveFilter = status !== "all" || eventId !== "all" || search.trim() !== "";

  function openDetail(order) {
    setSelected(order);
    setRefundOpen(false);
    setRefundReason("");
    setRefundType("full");
    setRefundAmount("");
    setRefundError("");
  }

  async function handleSubmitRefund(e) {
    e.preventDefault();
    if (!selected || !refundReason.trim()) return;
    setRefundError("");
    setRefundBusy(true);
    try {
      const res = await fetch(`/api/orders/${selected.id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: refundReason.trim(),
          refundType,
          refundAmount: refundType === "partial" ? Number(refundAmount) : selected.total,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal mengajukan refund.");
      setSelected(null);
      setRefundOpen(false);
      await loadHistory();
    } catch (err) {
      setRefundError(err.message);
    } finally {
      setRefundBusy(false);
    }
  }

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("all");
    setEventId("all");
    setPage(1);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="font-display text-3xl tracking-tight text-paper">Riwayat Pemesanan</h1>
          <p className="mt-1.5 text-sm text-silver-dim">
            {isSuperAdmin
              ? "Pantau seluruh transaksi pemesanan tiket, status Midtrans, dan pendapatan platform."
              : "Pantau seluruh riwayat pemesanan dan status pembayaran tiket konser."}
          </p>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Total Pesanan</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">
            {data.summary.totalOrders.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Tiket Terjual / Lunas</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-gold-text">
            {data.summary.paidTickets.toLocaleString("id-ID")}
            <span className="ml-1.5 text-xs font-normal text-silver-dim">
              ({data.summary.paidOrders} order)
            </span>
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Menunggu Pembayaran</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">
            {data.summary.pendingOrders.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Gagal / Kedaluwarsa</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-red">
            {data.summary.failedOrExpiredOrders.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      {/* Super Admin Revenue Visibility */}
      {isSuperAdmin && (
        <div className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
          <div className="bg-panel px-5 py-4">
            <p className="text-xs font-medium text-silver-dim">Total Pendapatan Transaksi Lunas</p>
            <p className="tabular-nums mt-1.5 font-display text-2xl text-gold-text">
              {formatIDR(data.summary.totalRevenue)}
            </p>
          </div>
          <div className="bg-panel px-5 py-4">
            <p className="text-xs font-medium text-silver-dim">Total Biaya Admin Terkumpul</p>
            <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">
              {formatIDR(data.summary.totalAdminFees)}
            </p>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2.5 rounded-lg border border-line bg-panel px-3.5 py-2 focus-within:border-gold">
          <Search size={15} className="shrink-0 text-silver-dim" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari Order ID, nama/email customer, atau nama konser…"
            className="w-full bg-transparent text-sm text-paper placeholder:text-silver-dim focus:outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter status pembayaran"
          className="rounded-lg border border-line bg-panel px-3 py-2 text-sm text-paper focus:border-gold focus:outline-none"
        >
          <option value="all">Semua status</option>
          <option value="paid">Lunas (Settlement)</option>
          <option value="checked_in">Sudah Check-in</option>
          <option value="pending">Menunggu Pembayaran</option>
          <option value="expired">Kedaluwarsa</option>
          <option value="cancelled">Dibatalkan</option>
          <option value="failed">Gagal</option>
          <option value="refund_requested">Refund Diajukan</option>
          <option value="refunded">Refund Selesai</option>
          <option value="blocked">Diblokir</option>
        </select>

        <select
          value={eventId}
          onChange={(e) => {
            setEventId(e.target.value);
            setPage(1);
          }}
          aria-label="Filter konser"
          className="max-w-xs rounded-lg border border-line bg-panel px-3 py-2 text-sm text-paper focus:border-gold focus:outline-none"
        >
          <option value="all">Semua konser</option>
          {data.events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-medium text-silver hover:bg-panel-raised hover:text-paper"
          >
            <RotateCcw size={13} /> Reset
          </button>
        )}
      </div>

      {/* Orders Table */}
      <div className="mt-5 overflow-hidden rounded-xl border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-panel-raised text-left text-xs uppercase tracking-wide text-silver-dim">
                <th className="px-4 py-3 font-medium">Order ID</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Konser & Kategori</th>
                <th className="px-4 py-3 text-right font-medium">Total Bayar</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Tanggal</th>
                <th className="px-4 py-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-silver-dim">
                    Memuat riwayat pemesanan…
                  </td>
                </tr>
              )}

              {!loading && data.items.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-silver-dim">
                    Tidak ada transaksi yang cocok dengan filter saat ini.
                  </td>
                </tr>
              )}

              {!loading &&
                data.items.map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-panel-raised/60">
                    <td className="px-4 py-3.5 align-top">
                      <p className="tabular-nums font-mono text-xs font-semibold text-paper">{o.id}</p>
                      {o.ticketCode && (
                        <p className="tabular-nums mt-0.5 font-mono text-[11px] text-gold-text">
                          {o.ticketCode}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-paper">{o.buyerName}</p>
                      <p className="text-xs text-silver-dim">{o.buyerEmail}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-paper">{o.event?.name ?? "—"}</p>
                      <p className="tabular-nums mt-0.5 text-xs text-silver-dim">
                        {o.category?.name ?? "Tiket"} · {o.qty} tiket
                        {o.seats?.length > 0 ? ` (${o.seats.join(", ")})` : ""}
                      </p>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right align-top font-semibold text-paper">
                      {formatIDR(o.total)}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          STATUS_BADGE[o.status] ?? "bg-panel-raised text-silver"
                        }`}
                      >
                        {STATUS_LABEL[o.status] ?? o.status}
                      </span>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 align-top text-xs text-silver-dim">
                      {formatDateTime(o.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <button
                        type="button"
                        onClick={() => openDetail(o)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink px-2.5 py-1.5 text-xs font-medium text-paper transition-colors hover:border-gold/50 hover:text-gold-text"
                      >
                        <Eye size={13} /> Detail
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-silver-dim">
          <p className="tabular-nums">
            Halaman {data.pagination.page} dari {data.pagination.totalPages} ·{" "}
            {data.pagination.total.toLocaleString("id-ID")} pesanan
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-ink px-3 py-1.5 font-medium text-paper transition-colors hover:border-gold/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-ink px-3 py-1.5 font-medium text-paper transition-colors hover:border-gold/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Berikutnya <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Transaction & Ticket Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-panel p-6">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-gold-text">
                  Detail Transaksi & Tiket
                </p>
                <h2 className="tabular-nums mt-1 font-mono text-lg font-semibold text-paper">
                  {selected.id}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup modal"
                className="rounded-lg border border-line p-1.5 text-silver-dim hover:bg-panel-raised hover:text-paper"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-silver-dim">Status Pembayaran</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    STATUS_BADGE[selected.status] ?? "bg-panel-raised text-silver"
                  }`}
                >
                  {STATUS_LABEL[selected.status] ?? selected.status}
                </span>
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-ink p-4">
                <Row label="Nama Pemesan" value={selected.buyerName} />
                <Row label="Email" value={selected.buyerEmail} />
                <Row label="Konser" value={selected.event?.name ?? "—"} />
                <Row
                  label="Jadwal & Venue"
                  value={
                    selected.event
                      ? `${formatDate(selected.event.date)} · ${selected.event.venue}, ${selected.event.city}`
                      : "—"
                  }
                />
                <Row label="Kategori Tiket" value={`${selected.category?.name ?? "—"} × ${selected.qty}`} numeric />
                {selected.seats?.length > 0 && (
                  <Row label="Nomor Bangku" value={selected.seats.join(", ")} numeric />
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-ink p-4">
                <Row label="Subtotal Tiket" value={formatIDR(selected.subtotal)} numeric />
                <Row label="Biaya Admin" value={formatIDR(selected.adminFee)} numeric />
                <Row label="Total Pembayaran" value={formatIDR(selected.total)} numeric strong />
                <Row label="Metode Bayar" value={selected.paymentMethod || "—"} />
                <Row label="Waktu Transaksi" value={formatDateTime(selected.createdAt)} numeric />
                {selected.paymentRef && <Row label="Referensi Midtrans" value={selected.paymentRef} numeric />}
              </div>

              {selected.ticketCode && (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-ink p-5 text-center">
                  <div className="flex h-36 w-36 items-center justify-center rounded-xl border border-line bg-white p-2.5">
                    <QrCode size={108} className="text-[#18181b]" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-widest text-silver-dim">
                      Kode Tiket Unik
                    </p>
                    <p className="tabular-nums mt-0.5 font-mono text-sm font-semibold text-gold-text">
                      {selected.ticketCode}
                    </p>
                  </div>
                </div>
              )}

              {selected.status === "paid" && (
                <div className="border-t border-line pt-4">
                  {!refundOpen ? (
                    <button
                      type="button"
                      onClick={() => setRefundOpen(true)}
                      className="w-full rounded-lg border border-red/40 py-2.5 text-xs font-semibold text-red transition-colors hover:bg-red/10"
                    >
                      Ajukan Refund Tiket (Admin / Promotor)
                    </button>
                  ) : (
                    <form onSubmit={handleSubmitRefund} className="space-y-3 rounded-xl border border-red/30 bg-ink p-4">
                      <p className="text-xs font-semibold text-red">Ajukan Pengembalian Dana Tiket</p>
                      <select
                        value={refundType}
                        onChange={(e) => setRefundType(e.target.value)}
                        className="w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs text-paper focus:border-gold focus:outline-none"
                      >
                        <option value="full">Refund Penuh (100% · {formatIDR(selected.total)})</option>
                        <option value="partial">Refund Sebagian (Nominal Custom)</option>
                      </select>
                      {refundType === "partial" && (
                        <input
                          type="number"
                          min="1"
                          max={Math.max(1, selected.total - 1)}
                          value={refundAmount}
                          onChange={(e) => setRefundAmount(e.target.value)}
                          placeholder={`Nominal refund (< ${selected.total})`}
                          className="tabular-nums w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
                        />
                      )}
                      <textarea
                        required
                        rows={2}
                        value={refundReason}
                        onChange={(e) => setRefundReason(e.target.value)}
                        placeholder="Alasan refund dari promotor / admin..."
                        className="w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
                      />
                      {refundError && <p className="text-xs text-red">{refundError}</p>}
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={refundBusy}
                          className="rounded-lg bg-red px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          {refundBusy ? "Mengirim…" : "Kirim Pengajuan Refund"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRefundOpen(false)}
                          className="text-xs text-silver-dim hover:text-paper"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, numeric = false, strong = false }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-silver-dim">{label}</span>
      <span
        className={`text-right ${strong ? "font-semibold text-gold-text" : "font-medium text-paper"} ${
          numeric ? "tabular-nums" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
