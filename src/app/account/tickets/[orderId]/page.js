"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { formatDate, formatIDR } from "@/lib/format";
import { parseSeats } from "@/lib/seats";
import PublicHeader from "@/components/PublicHeader";
import RequireRole from "@/components/RequireRole";
import { ArrowLeft, QrCode, Clock, CreditCard, RefreshCw, Crown } from "lucide-react";

const METHODS = ["QRIS", "Virtual Account BCA", "GoPay"];

function useCountdown(iso) {
  const [left, setLeft] = useState(() => (iso ? new Date(iso).getTime() - Date.now() : 0));
  useEffect(() => {
    if (!iso) return;
    const tick = () => setLeft(new Date(iso).getTime() - Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [iso]);
  const s = Math.max(0, Math.floor(left / 1000));
  return {
    expired: left <= 0,
    label: `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`,
  };
}

function PendingPanel({ order }) {
  const { startPayment, mockPay, cancelOrder, syncPayment, refreshOrders } = useData();
  const [mode, setMode] = useState(null);
  const [method, setMethod] = useState(METHODS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const countdown = useCountdown(order.paymentExpiresAt);

  useEffect(() => {
    fetch("/api/payments/mode").then((r) => r.json()).then((d) => setMode(d.mode)).catch(() => {});
  }, []);

  // Poll for status changes (webhook or sync) while waiting.
  useEffect(() => {
    if (!mode) return;
    const t = setInterval(() => {
      (mode === "midtrans" ? syncPayment(order.id) : refreshOrders()).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [mode, order.id, syncPayment, refreshOrders]);

  async function run(fn) {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const payWithMidtrans = () =>
    run(async () => {
      const info = await startPayment(order.id);
      window.location.href = info.redirectUrl;
    });

  return (
    <div className="mt-5 rounded-xl border border-gold/40 bg-panel p-6">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold text-gold-text">
          <Clock size={15} /> Menunggu pembayaran
        </p>
        <p className="tabular-nums font-display text-xl text-paper">{countdown.label}</p>
      </div>
      <p className="tabular-nums mt-2 text-sm leading-relaxed text-silver-dim">
        Selesaikan pembayaran <span className="font-medium text-paper">{formatIDR(order.total)}</span> sebelum waktu habis, atau pesanan dibatalkan otomatis.
      </p>

      {mode === "mock" && (
        <div className="mt-5 space-y-3">
          <p className="text-xs text-silver-dim">
            Mode simulasi — belum ada kunci Midtrans. Pilih metode lalu simulasikan hasilnya.
          </p>
          <div className="grid grid-cols-1 gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={`rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                  method === m
                    ? "border-gold bg-gold/10 text-paper"
                    : "border-line bg-ink text-silver hover:border-silver-dim"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              disabled={busy}
              onClick={() => run(() => mockPay(order.id, "success", method))}
              className="flex-1 rounded-lg bg-gold py-2.5 text-sm font-semibold text-on-gold hover:opacity-90 disabled:opacity-60"
            >
              Simulasikan berhasil
            </button>
            <button
              disabled={busy}
              onClick={() => run(() => mockPay(order.id, "failed", method))}
              className="rounded-lg border border-line px-3.5 py-2.5 text-sm font-medium text-silver-dim hover:border-red hover:text-red disabled:opacity-60"
            >
              Simulasikan gagal
            </button>
          </div>
        </div>
      )}

      {mode === "midtrans" && (
        <div className="mt-5 space-y-2.5">
          <button
            disabled={busy || countdown.expired}
            onClick={payWithMidtrans}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gold py-3 text-sm font-semibold text-on-gold hover:opacity-90 disabled:opacity-60"
          >
            <CreditCard size={16} /> Bayar sekarang
          </button>
          <button
            disabled={busy}
            onClick={() => run(() => syncPayment(order.id))}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-ink py-2.5 text-sm font-medium text-silver transition-colors hover:border-gold/50 hover:text-paper disabled:opacity-60"
          >
            <RefreshCw size={14} /> Saya sudah bayar, cek status
          </button>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red">{error}</p>}

      <button
        disabled={busy}
        onClick={() => run(() => cancelOrder(order.id))}
        className="mt-4 text-xs font-medium text-silver-dim transition-colors hover:text-red"
      >
        Batalkan pesanan
      </button>
    </div>
  );
}

function TicketBody() {
  const { orderId } = useParams();
  const { getOrder, getEvent, requestRefund, loading } = useData();
  const { session } = useAuth();
  const [reason, setReason] = useState("");
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [isVipNow, setIsVipNow] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session?.role !== "customer") return;
    fetch("/api/subscriptions/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setIsVipNow(Boolean(d.isVip));
      })
      .catch(() => {});
  }, [session?.role]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <PublicHeader />
        <p className="p-10 text-center text-sm text-silver-dim">Memuat data…</p>
      </div>
    );
  }

  const order = getOrder(orderId);
  if (!order || order.buyerEmail !== session.email) {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <PublicHeader />
        <p className="p-10 text-center text-sm text-silver-dim">Tiket tidak ditemukan.</p>
      </div>
    );
  }
  const event = getEvent(order.eventId);
  const category = event?.categories.find((c) => c.id === order.categoryId);
  const seats = parseSeats(order.seats);
  const adminFee = order.adminFee ?? 0;
  const ticketSubtotal = Math.max(0, order.total - adminFee);
  const hasTicket = ["paid", "checked_in", "refund_requested", "refunded"].includes(order.status);
  const isVipTicket = Boolean(order.isVipMember || isVipNow);

  async function submitRefund(e) {
    e.preventDefault();
    if (!reason.trim()) return;
    try {
      await requestRefund(order.id, reason.trim());
      setShowRefundForm(false);
    } catch (err) {
      setError(err.message);
    }
  }

  const endedMessage = {
    expired: "Waktu pembayaran habis. Pesanan dibatalkan dan tiket dikembalikan ke stok.",
    cancelled: "Pesanan ini dibatalkan.",
    failed: "Pembayaran gagal. Kamu bisa memesan ulang dari halaman event.",
    blocked: "Pesanan ini diblokir oleh tim kami. Hubungi bantuan untuk info lebih lanjut.",
  }[order.status];

  return (
    <div className="min-h-screen bg-ink text-paper">
      <PublicHeader />
      <main className="mx-auto max-w-md px-6 py-8 pb-16">
        <Link
          href="/account"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-silver-dim transition-colors hover:text-paper"
        >
          <ArrowLeft size={15} /> Riwayat transaksi
        </Link>

        {order.status === "pending" && <PendingPanel order={order} />}

        {endedMessage && (
          <p className="mt-5 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-silver-dim">
            {endedMessage}
          </p>
        )}

        <div className={`mt-5 overflow-hidden rounded-xl border border-line bg-panel ${hasTicket ? "" : "opacity-75"}`}>
          <div className="border-b border-dashed border-line p-6 text-center">
            <div className="flex items-center justify-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-gold-text">
                {order.status === "checked_in" ? "Sudah Check-in" : hasTicket ? "E-Tiket Resmi" : "Ringkasan Pesanan"}
              </p>
              {hasTicket && isVipTicket && (
                <span className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-text">
                  <Crown size={11} /> VIP FAST-TRACK
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl tracking-tight text-paper">{event?.name}</h1>
            <p className="mt-1.5 text-sm text-silver">
              {event?.venue}, {event?.city}
            </p>
            <p className="tabular-nums mt-0.5 text-sm text-silver-dim">
              {formatDate(event?.date)}
              {event?.time ? `, ${event.time}` : ""}
            </p>
          </div>

          {hasTicket && (
            <div className="flex flex-col items-center gap-3.5 p-6">
              <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-line bg-white p-3">
                <QrCode size={120} className="text-[#18181b]" />
              </div>
              <div className="text-center">
                <p className="text-[11px] font-medium uppercase tracking-widest text-silver-dim">
                  Kode Booking / Check-in
                </p>
                <p className="tabular-nums mt-1 font-mono text-base font-semibold tracking-wider text-gold-text">
                  OVT-{String(order.id).replace(/^ord_/i, "").toUpperCase()}
                </p>
              </div>
              <p className="text-xs text-silver-dim">Tunjukkan kode ini di pintu masuk venue</p>
            </div>
          )}

          <div className="space-y-2.5 border-t border-dashed border-line p-6 text-sm">
            <Row label="Kategori" value={category?.name} />
            <Row label="Jumlah" value={`${order.qty} tiket`} numeric />
            {seats.length > 0 && <Row label="Nomor bangku" value={seats.join(", ")} numeric />}
            {adminFee > 0 && <Row label="Subtotal tiket" value={formatIDR(ticketSubtotal)} numeric />}
            {adminFee > 0 && <Row label="Biaya admin" value={formatIDR(adminFee)} numeric />}
            <Row label="Total bayar" value={formatIDR(order.total)} numeric />
            <Row label="Kode pesanan" value={order.id} numeric />
            <Row label="Atas nama" value={order.buyerName} />
            {order.paymentMethod && hasTicket && <Row label="Metode bayar" value={order.paymentMethod} />}
            {order.status === "checked_in" && order.checkedInAt && (
              <Row label="Waktu check-in" value={new Date(order.checkedInAt).toLocaleString("id-ID")} numeric />
            )}
          </div>
        </div>

        {order.status === "paid" && !showRefundForm && (
          <button
            onClick={() => setShowRefundForm(true)}
            className="mt-4 w-full rounded-lg border border-line bg-panel px-4 py-2.5 text-sm font-medium text-silver transition-colors hover:border-red/50 hover:text-red"
          >
            Ajukan refund
          </button>
        )}

        {order.status === "refund_requested" && (
          <p className="mt-4 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-silver-dim">
            Permintaan refund kamu sedang ditinjau tim kami.
          </p>
        )}
        {order.status === "refunded" && (
          <p className="mt-4 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm font-medium text-gold-text">
            Refund untuk pesanan ini sudah selesai diproses.
          </p>
        )}

        {showRefundForm && (
          <form onSubmit={submitRefund} className="mt-4 space-y-3 rounded-xl border border-line bg-panel p-5">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-paper">Alasan refund</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Ceritakan alasan kamu mengajukan refund"
                className="w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
              />
            </label>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold hover:opacity-90"
              >
                Kirim permintaan
              </button>
              <button
                type="button"
                onClick={() => setShowRefundForm(false)}
                className="text-sm text-silver-dim hover:text-paper"
              >
                Batal
              </button>
            </div>
            {error && <p className="text-sm text-red">{error}</p>}
          </form>
        )}
      </main>
    </div>
  );
}

function Row({ label, value, numeric = false }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-silver-dim">{label}</span>
      <span className={`font-medium text-paper ${numeric ? "tabular-nums" : ""}`}>{value ?? "—"}</span>
    </div>
  );
}

export default function TicketPage() {
  return (
    <RequireRole roles={["customer"]}>
      <TicketBody />
    </RequireRole>
  );
}
