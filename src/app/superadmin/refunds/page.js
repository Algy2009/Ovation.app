"use client";

import { useState } from "react";
import { useData } from "@/lib/store";
import { formatIDR } from "@/lib/format";
import { Check, X } from "lucide-react";

const STATUS_STYLE = {
  pending: "bg-gold/15 text-gold-text",
  approved: "bg-panel-raised text-silver",
  rejected: "bg-red/15 text-red",
};
const STATUS_LABEL = { pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak" };

export default function RefundsPage() {
  const { refundRequests, orders, events, approveRefund, rejectRefund, loading } = useData();
  const [modes, setModes] = useState({});
  const [amounts, setAmounts] = useState({});

  if (loading) return <p className="text-silver-dim">Memuat data…</p>;

  const pending = refundRequests.filter((r) => r.status === "pending");
  const decided = refundRequests.filter((r) => r.status !== "pending");

  function eventNameFor(orderId) {
    const order = orders.find((o) => o.id === orderId);
    const event = events.find((e) => e.id === order?.eventId);
    return { order, event };
  }

  async function handleApprove(r, order) {
    const type = modes[r.id] || "full";
    const payload =
      type === "partial"
        ? { refundType: "partial", refundAmount: Number(amounts[r.id] || 0) }
        : { refundType: "full", refundAmount: order?.total ?? 0 };
    try {
      await approveRefund(r.id, payload);
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl tracking-tight text-paper">Refund & komplain</h1>
      <p className="mt-1 text-sm text-silver-dim">
        Tinjau pengajuan pengembalian dana dari Admin / Promotor (bisa disetujui Full 100% atau Sebagian).
      </p>

      <h2 className="mt-8 font-display text-lg tracking-tight text-paper">Menunggu keputusan</h2>
      <div className="mt-3 space-y-3">
        {pending.length === 0 && (
          <p className="rounded-lg border border-dashed border-line px-5 py-6 text-center text-sm text-silver-dim">
            Tidak ada permintaan refund yang menunggu.
          </p>
        )}
        {pending.map((r) => {
          const { order, event } = eventNameFor(r.orderId);
          const type = modes[r.id] || r.refundType || "full";
          const defaultPartial = r.refundType === "partial" && r.refundAmount ? String(r.refundAmount) : "";
          return (
            <div key={r.id} className="rounded-md border border-line bg-panel px-5 py-4">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                <div>
                  <p className="text-sm font-medium text-paper">
                    {order?.buyerName} · {event?.name}
                  </p>
                  <p className="tabular-nums text-xs text-silver-dim">
                    {order?.qty} tiket · {formatIDR(order?.total ?? 0)} · Pesanan {order?.id}
                  </p>
                  <p className="mt-2 max-w-lg text-sm text-silver">&ldquo;{r.reason}&rdquo;</p>

                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <select
                      value={type}
                      onChange={(e) => setModes((m) => ({ ...m, [r.id]: e.target.value }))}
                      className="rounded-md border border-line bg-ink px-2.5 py-1.5 text-xs text-paper focus:border-gold focus:outline-none"
                    >
                      <option value="full">Refund Penuh (100% · {formatIDR(order?.total ?? 0)})</option>
                      <option value="partial">Refund Sebagian (Nominal Custom)</option>
                    </select>
                    {type === "partial" && (
                      <input
                        type="number"
                        min="1"
                        max={Math.max(1, (order?.total ?? 1) - 1)}
                        value={amounts[r.id] ?? defaultPartial}
                        onChange={(e) => setAmounts((a) => ({ ...a, [r.id]: e.target.value }))}
                        placeholder="Nominal refund (Rp)"
                        className="tabular-nums w-44 rounded-md border border-line bg-ink px-3 py-1.5 text-xs text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
                      />
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => handleApprove(r, order)}
                    className="flex items-center gap-1.5 rounded-md bg-gold px-3 py-2 text-sm font-medium text-on-gold hover:opacity-90"
                  >
                    <Check size={14} /> Setujui
                  </button>
                  <button
                    onClick={() => rejectRefund(r.id).catch((err) => alert(err.message))}
                    className="flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-sm text-silver-dim hover:border-red hover:text-red"
                  >
                    <X size={14} /> Tolak
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mt-10 font-display text-lg tracking-tight text-paper">Riwayat</h2>
      <div className="mt-3 divide-y divide-line rounded-lg border border-line bg-panel">
        {decided.length === 0 && <p className="px-5 py-4 text-sm text-silver-dim">Belum ada riwayat.</p>}
        {decided.map((r) => {
          const { order, event } = eventNameFor(r.orderId);
          const approvedAmt = r.refundAmount ?? order?.total ?? 0;
          return (
            <div key={r.id} className="flex items-center justify-between px-5 py-3.5">
              <div>
                <p className="text-sm text-paper">{order?.buyerName} · {event?.name}</p>
                <p className="tabular-nums text-xs text-silver-dim">
                  {r.status === "approved"
                    ? `${r.refundType === "partial" ? "Refund Sebagian" : "Refund Penuh"} · ${formatIDR(approvedAmt)}`
                    : formatIDR(order?.total ?? 0)}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[11px] ${STATUS_STYLE[r.status]}`}>
                {STATUS_LABEL[r.status]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
