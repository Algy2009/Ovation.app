"use client";

import { useCallback, useEffect, useState } from "react";
import { formatIDR } from "@/lib/format";
import { Download } from "lucide-react";

export default function ReconciliationPage() {
  const [selectedEventId, setSelectedEventId] = useState("all");
  const [data, setData] = useState({
    rows: [],
    totals: { tickets: 0, gross: 0, fee: 0, adminFee: 0, platformTotal: 0, net: 0 },
    events: [],
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = selectedEventId !== "all" ? `?eventId=${encodeURIComponent(selectedEventId)}` : "";
      const res = await fetch(`/api/admin/reconciliation${qs}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [selectedEventId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function exportCsv() {
    const header = [
      "Event",
      "Kategori",
      "Terjual (Lunas)",
      "Harga",
      "Subtotal Tiket",
      "Potongan Platform (5%)",
      "Biaya Admin",
      "Diterima Organizer (95%)",
    ];
    const lines = data.rows.map((r) =>
      [r.eventName, r.categoryName, r.sold, r.price, r.gross, r.fee, r.adminFee, r.net].join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekonsiliasi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl tracking-tight text-paper">Rekonsiliasi pendapatan</h1>
          <p className="mt-1 text-sm text-silver-dim">
            Dihitung dari transaksi berstatus Lunas / Check-in (tidak termasuk refund). Potongan platform 5% dari subtotal tiket.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            aria-label="Filter konser"
            className="max-w-xs rounded-md border border-line bg-panel px-3 py-2 text-sm text-paper focus:border-gold focus:outline-none"
          >
            <option value="all">Semua konser</option>
            {data.events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
          <button
            onClick={exportCsv}
            className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm text-silver hover:border-gold hover:text-gold-text"
          >
            <Download size={15} /> Ekspor CSV
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Subtotal Tiket Lunas</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">{formatIDR(data.totals.gross)}</p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Potongan Platform (5%)</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">{formatIDR(data.totals.fee)}</p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Biaya Admin Platform</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">{formatIDR(data.totals.adminFee)}</p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Hak Bersih EO (95%)</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-gold-text">{formatIDR(data.totals.net)}</p>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-xl border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-panel-raised text-left text-xs uppercase tracking-wide text-silver-dim">
                <th className="px-4 py-3 font-medium">Event / Kategori</th>
                <th className="px-4 py-3 text-right font-medium">Terjual</th>
                <th className="px-4 py-3 text-right font-medium">Subtotal Tiket</th>
                <th className="px-4 py-3 text-right font-medium">Potongan 5%</th>
                <th className="px-4 py-3 text-right font-medium">Diterima EO (95%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-silver-dim">Memuat data rekonsiliasi…</td>
                </tr>
              )}
              {!loading && data.rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-silver-dim">
                    Belum ada transaksi lunas untuk filter konser ini.
                  </td>
                </tr>
              )}
              {!loading &&
                data.rows.map((r) => (
                  <tr key={`${r.eventId}-${r.categoryId}`} className="hover:bg-panel-raised/60">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-paper">{r.eventName}</p>
                      <p className="text-xs text-silver-dim">{r.categoryName}</p>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-silver">
                      {r.sold.toLocaleString("id-ID")}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-paper">
                      {formatIDR(r.gross)}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-silver-dim">
                      {formatIDR(r.fee)}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right font-semibold text-gold-text">
                      {formatIDR(r.net)}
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
