"use client";

import { useCallback, useEffect, useState } from "react";
import { formatIDR } from "@/lib/format";
import { Landmark, ArrowUpRight, CheckCircle2 } from "lucide-react";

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

export default function SuperAdminWithdrawalsPage() {
  const [data, setData] = useState({
    summary: {
      ticketAutoCutFee: 0,
      membershipRevenue: 0,
      grossPlatformBalance: 0,
      totalWithdrawn: 0,
      availableBalance: 0,
    },
    history: [],
  });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    amount: "",
    bankName: "BCA",
    accountNumber: "",
    accountHolder: "",
    source: "all",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/superadmin/withdrawals");
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/superadmin/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses penarikan dana.");
      }
      setData(json);
      setNotice(`Penarikan dana sebesar ${formatIDR(Number(form.amount))} ke ${form.bankName} berhasil dicatat.`);
      setForm((f) => ({ ...f, amount: "", notes: "" }));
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
          <Landmark size={24} className="text-gold-text" />
          Penarikan Dana Pemilik Platform
        </h1>
        <p className="mt-1.5 text-sm text-silver-dim">
          Tarik pendapatan bagian pemilik platform dari auto-potong 5% tiket + biaya admin serta langganan VIP Pass.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Saldo Tersedia</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-gold-text">
            {formatIDR(data.summary.availableBalance)}
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Auto-Potong Tiket (5% + Admin)</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">
            {formatIDR(data.summary.ticketAutoCutFee)}
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Pendapatan VIP Pass</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-paper">
            {formatIDR(data.summary.membershipRevenue)}
          </p>
        </div>
        <div className="bg-panel px-5 py-4">
          <p className="text-xs font-medium text-silver-dim">Total Sudah Ditarik</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl text-silver">
            {formatIDR(data.summary.totalWithdrawn)}
          </p>
        </div>
      </div>

      {/* Withdrawal Form */}
      <form onSubmit={handleSubmit} className="mt-8 rounded-xl border border-line bg-panel p-6">
        <h2 className="font-display text-lg tracking-tight text-paper">Buat Penarikan Baru</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-silver">Nominal Penarikan (IDR)</span>
            <input
              type="number"
              min="1"
              max={data.summary.availableBalance || undefined}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder={`Maks. ${data.summary.availableBalance}`}
              className="tabular-nums w-full rounded-lg border border-line bg-ink px-3.5 py-2 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-silver">Sumber Dana</span>
            <select
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              className="w-full rounded-lg border border-line bg-ink px-3.5 py-2 text-sm text-paper focus:border-gold focus:outline-none"
            >
              <option value="all">Gabungan (Auto-Potong + Membership)</option>
              <option value="auto_cut">Auto-Potong Platform (Tiket)</option>
              <option value="membership">Membership VIP Pass</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-silver">Bank / E-Wallet Tujuan</span>
            <input
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              placeholder="BCA / Mandiri / BRI"
              className="w-full rounded-lg border border-line bg-ink px-3.5 py-2 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-silver">Nomor Rekening</span>
            <input
              value={form.accountNumber}
              onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
              placeholder="1234567890"
              className="tabular-nums w-full rounded-lg border border-line bg-ink px-3.5 py-2 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-silver">Atas Nama</span>
            <input
              value={form.accountHolder}
              onChange={(e) => setForm({ ...form, accountHolder: e.target.value })}
              placeholder="PT Ovation Indonesia"
              className="w-full rounded-lg border border-line bg-ink px-3.5 py-2 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-silver">Catatan (Opsional)</span>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Pencairan periode bulan ini"
              className="w-full rounded-lg border border-line bg-ink px-3.5 py-2 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
          </label>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-red/30 bg-red/10 px-3.5 py-2.5 text-sm text-red">{error}</p>
        )}
        {notice && (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-gold/40 bg-gold/15 px-3.5 py-2.5 text-sm font-medium text-gold-text">
            <CheckCircle2 size={16} /> {notice}
          </p>
        )}

        <div className="mt-5 flex items-center gap-3">
          <button
            type="submit"
            disabled={submitting || data.summary.availableBalance <= 0}
            className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:opacity-45"
          >
            <ArrowUpRight size={16} /> {submitting ? "Memproses…" : "Tarik Dana Sekarang"}
          </button>
          <button
            type="button"
            disabled={data.summary.availableBalance <= 0}
            onClick={() => setForm((f) => ({ ...f, amount: String(data.summary.availableBalance) }))}
            className="rounded-lg border border-line bg-ink px-3.5 py-2.5 text-xs font-medium text-silver hover:border-gold/50 hover:text-paper disabled:opacity-40"
          >
            Tarik Semua Saldo
          </button>
        </div>
      </form>

      {/* Withdrawal History */}
      <h2 className="mt-10 font-display text-lg tracking-tight text-paper">Riwayat Penarikan Dana</h2>
      <div className="mt-4 overflow-hidden rounded-xl border border-line bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-panel-raised text-left text-xs uppercase tracking-wide text-silver-dim">
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Rekening Tujuan</th>
                <th className="px-4 py-3 font-medium">Sumber</th>
                <th className="px-4 py-3 text-right font-medium">Nominal</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-silver-dim">Memuat riwayat…</td>
                </tr>
              )}
              {!loading && data.history.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-silver-dim">
                    Belum ada riwayat penarikan dana.
                  </td>
                </tr>
              )}
              {!loading &&
                data.history.map((w) => (
                  <tr key={w.id} className="hover:bg-panel-raised/60">
                    <td className="tabular-nums px-4 py-3 font-mono text-xs font-semibold text-paper">{w.id}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-paper">
                        {w.bankName} · <span className="tabular-nums">{w.accountNumber}</span>
                      </p>
                      <p className="text-xs text-silver-dim">{w.accountHolder}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-silver">
                      {w.source === "membership"
                        ? "Membership VIP"
                        : w.source === "auto_cut"
                          ? "Auto-Potong Tiket"
                          : "Gabungan"}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-semibold text-gold-text">
                      {formatIDR(w.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[11px] font-medium text-gold-text">
                        Berhasil
                      </span>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-xs text-silver-dim">
                      {formatDateTime(w.createdAt)}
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
