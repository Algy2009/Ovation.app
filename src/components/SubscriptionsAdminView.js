"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate, formatIDR } from "@/lib/format";
import { Search, ChevronLeft, ChevronRight, Crown, RotateCcw } from "lucide-react";

const STATUS_LABEL = {
  active: "Aktif",
  pending: "Menunggu Bayar",
  expired: "Kedaluwarsa",
  failed: "Gagal",
};

const STATUS_BADGE = {
  active: "border border-gold/40 bg-gold/15 text-gold-text",
  pending: "border border-gold/30 bg-gold/10 text-gold-text",
  expired: "bg-panel-raised text-silver-dim",
  failed: "border border-red/30 bg-red/10 text-red",
};

export default function SubscriptionsAdminView({ isSuperAdmin = false }) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState({
    items: [],
    summary: { activeMembers: 0, totalTransactions: 0, totalRevenue: 0 },
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        status,
      });
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/admin/subscriptions?${params.toString()}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const hasFilter = status !== "all" || search.trim() !== "";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-3xl tracking-tight text-paper">
            <Crown size={24} className="text-gold-text" />
            Langganan VIP
          </h1>
          <p className="mt-1.5 text-sm text-silver-dim">
            {isSuperAdmin
              ? "Pantau member VIP Pass aktif, riwayat transaksi langganan, dan total pendapatan membership."
              : "Pantau status keanggotaan VIP Pass dan riwayat transaksi langganan customer."}
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div
        className={`mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line ${
          isSuperAdmin ? "sm:grid-cols-3" : "sm:grid-cols-2"
        }`}
      >
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Member Aktif</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-gold-text">
            {data.summary.activeMembers.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Total Transaksi Langganan</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">
            {data.summary.totalTransactions.toLocaleString("id-ID")}
          </p>
        </div>
        {isSuperAdmin && (
          <div className="bg-panel px-5 py-4">
            <p className="text-xs font-medium text-silver-dim">Total Pendapatan VIP Pass</p>
            <p className="tabular-nums mt-1.5 font-display text-2xl text-gold-text">
              {formatIDR(data.summary.totalRevenue)}
            </p>
          </div>
        )}
      </div>

      {/* Search & Status Filter */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2.5 rounded-lg border border-line bg-panel px-3.5 py-2 focus-within:border-gold">
          <Search size={15} className="shrink-0 text-silver-dim" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari Order ID, nama/email customer, atau nama paket…"
            className="w-full bg-transparent text-sm text-paper placeholder:text-silver-dim focus:outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter status langganan"
          className="rounded-lg border border-line bg-panel px-3 py-2 text-sm text-paper focus:border-gold focus:outline-none"
        >
          <option value="all">Semua status</option>
          <option value="active">Aktif</option>
          <option value="pending">Menunggu Bayar</option>
          <option value="expired">Kedaluwarsa</option>
          <option value="failed">Gagal</option>
        </select>

        {hasFilter && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              setSearch("");
              setStatus("all");
              setPage(1);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-medium text-silver hover:bg-panel-raised hover:text-paper"
          >
            <RotateCcw size={13} /> Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="mt-5 overflow-hidden rounded-xl border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-panel-raised text-left text-xs uppercase tracking-wide text-silver-dim">
                <th className="px-4 py-3 font-medium">Order ID</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Paket</th>
                <th className="px-4 py-3 text-right font-medium">Harga</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Masa Berlaku</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-silver-dim">
                    Memuat data langganan…
                  </td>
                </tr>
              )}
              {!loading && data.items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-silver-dim">
                    Belum ada transaksi langganan VIP Pass.
                  </td>
                </tr>
              )}
              {!loading &&
                data.items.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-panel-raised/60">
                    <td className="tabular-nums px-4 py-3.5 font-mono text-xs font-semibold text-paper">
                      {s.orderId}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-paper">{s.userName}</p>
                      <p className="text-xs text-silver-dim">{s.userEmail}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-paper">{s.planName}</p>
                      <p className="tabular-nums text-xs text-silver-dim">{s.durationDays} hari</p>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right font-semibold text-paper">
                      {formatIDR(s.pricePaid)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          STATUS_BADGE[s.status] ?? "bg-panel-raised text-silver"
                        }`}
                      >
                        {STATUS_LABEL[s.status] ?? s.status}
                      </span>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-xs text-silver-dim">
                      {s.startedAt && s.expiredAt
                        ? `${formatDate(s.startedAt.slice(0, 10))} – ${formatDate(s.expiredAt.slice(0, 10))}`
                        : "—"}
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
            {data.pagination.total.toLocaleString("id-ID")} transaksi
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
    </div>
  );
}
