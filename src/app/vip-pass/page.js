"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { formatDate, formatIDR } from "@/lib/format";
import PublicHeader from "@/components/PublicHeader";
import {
  Crown,
  Check,
  Sparkles,
  Zap,
  ShieldCheck,
  Ticket,
  RefreshCw,
} from "lucide-react";

const BENEFIT_CARDS = [
  {
    icon: Zap,
    title: "Early Access Pre-Sale",
    desc: "Beli tiket konser 24 jam lebih awal sebelum penjualan umum dibuka.",
  },
  {
    icon: ShieldCheck,
    title: "Gratis Biaya Admin Rp0",
    desc: "Bebas biaya admin 5% di setiap transaksi pembelian tiket selama membership aktif.",
  },
  {
    icon: Ticket,
    title: "Kuota Hingga 4 Tiket",
    desc: "Batas pembelian naik dari 2 tiket (Regular) menjadi hingga 4 tiket per transaksi.",
  },
  {
    icon: Sparkles,
    title: "Jalur Masuk VIP Fast-Track",
    desc: "Badge khusus VIP FAST-TRACK di E-Tiket untuk akses antrean prioritas di venue.",
  },
];

function VipPassBody() {
  const { session, loading: authLoading } = useAuth();
  const params = useSearchParams();
  const subOrderId = params.get("sub");

  const [plans, setPlans] = useState([]);
  const [me, setMe] = useState({ isVip: false, activeSubscription: null, history: [], paymentMode: "mock" });
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState(null);
  const [pendingMockOrder, setPendingMockOrder] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const plansRes = await fetch("/api/subscriptions/plans");
      if (plansRes.ok) {
        const pData = await plansRes.json();
        setPlans(Array.isArray(pData.plans) ? pData.plans : []);
      }

      if (session?.role === "customer") {
        const meRes = await fetch("/api/subscriptions/me");
        if (meRes.ok) {
          setMe(await meRes.json());
        }
      }
    } finally {
      setLoading(false);
    }
  }, [session?.role]);

  useEffect(() => {
    if (!authLoading) {
      loadData();
    }
  }, [authLoading, loadData]);

  // Auto-sync when returning from Midtrans Snap finish redirect (?sub=SUB-...)
  useEffect(() => {
    if (!subOrderId || session?.role !== "customer") return;
    fetch("/api/subscriptions/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: subOrderId }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.isVip) {
          setNotice("Pembayaran berhasil! VIP Pass kamu sudah aktif.");
          loadData();
        }
      })
      .catch(() => {});
  }, [subOrderId, session?.role, loadData]);

  async function handleSubscribe(plan) {
    setError("");
    setNotice("");
    setBusyPlan(plan.id);
    try {
      const res = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Gagal memulai pembayaran langganan.");
      }
      if (data.mode === "midtrans" && data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }
      setPendingMockOrder({ orderId: data.orderId, plan });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyPlan(null);
    }
  }

  async function handleMockConfirm(result) {
    if (!pendingMockOrder) return;
    setError("");
    setBusyPlan(pendingMockOrder.plan.id);
    try {
      const res = await fetch("/api/subscriptions/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: pendingMockOrder.orderId,
          mockResult: result,
          method: "Mock QRIS",
        }),
      });
      if (!res.ok) throw new Error("Gagal memproses status langganan.");
      setPendingMockOrder(null);
      setNotice(
        result === "success"
          ? "VIP Pass kamu berhasil diaktifkan! Semua benefit sudah langsung aktif."
          : "Pembayaran langganan disimulasikan gagal."
      );
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyPlan(null);
    }
  }

  async function syncPendingOrder(orderId) {
    setError("");
    const res = await fetch("/api/subscriptions/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    });
    if (res.ok) {
      await loadData();
    }
  }

  const pendingSub = me.history?.find((h) => h.status === "pending");

  return (
    <div className="min-h-screen bg-ink text-paper">
      <PublicHeader />

      <main className="mx-auto max-w-5xl px-6 py-10 pb-20">
        {/* Hero & Status Banner */}
        <section className="rounded-xl border border-line bg-panel p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-text">
                <Crown size={13} /> Ovation Membership
              </span>
              <h1 className="mt-3 font-display text-3xl tracking-tight text-paper sm:text-4xl">
                VIP Pass Membership
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-silver">
                Nikmati akses pre-sale konser favoritmu, gratis biaya admin di setiap pembelian tiket, kuota hingga 4 tiket, dan jalur masuk VIP Fast-Track.
              </p>
            </div>

            {session?.role === "customer" ? (
              <div
                className={`shrink-0 rounded-xl border p-4 sm:min-w-[260px] ${
                  me.isVip
                    ? "border-gold/50 bg-gold/10"
                    : "border-line bg-ink"
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-widest text-silver-dim">
                  Status Keanggotaan
                </p>
                {me.isVip && me.activeSubscription ? (
                  <>
                    <p className="mt-1 flex items-center gap-1.5 text-base font-bold text-gold-text">
                      <Crown size={16} /> VIP Pass Aktif
                    </p>
                    <p className="tabular-nums mt-1 text-xs text-silver">
                      {me.activeSubscription.plan?.name} · Berlaku s/d{" "}
                      <span className="font-medium text-paper">
                        {formatDate(me.activeSubscription.expiredAt?.slice(0, 10))}
                      </span>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-base font-semibold text-paper">Regular Member</p>
                    <p className="mt-1 text-xs text-silver-dim">
                      Upgrade ke VIP Pass untuk bebas biaya admin & early access.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <Link
                href="/login?next=/vip-pass"
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-on-gold hover:opacity-90"
              >
                Masuk untuk berlangganan
              </Link>
            )}
          </div>

          {notice && (
            <p className="mt-5 rounded-lg border border-gold/40 bg-gold/15 px-4 py-2.5 text-sm font-medium text-gold-text">
              {notice}
            </p>
          )}
          {error && (
            <p className="mt-5 rounded-lg border border-red/30 bg-red/10 px-4 py-2.5 text-sm text-red">
              {error}
            </p>
          )}

          {pendingSub && !pendingMockOrder && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-ink px-4 py-3 text-sm">
              <span className="text-silver">
                Ada transaksi langganan menunggu konfirmasi (<span className="font-mono text-paper">{pendingSub.orderId}</span>).
              </span>
              <button
                type="button"
                onClick={() => syncPendingOrder(pendingSub.orderId)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-paper hover:border-gold/50"
              >
                <RefreshCw size={13} /> Cek Status Pembayaran
              </button>
            </div>
          )}
        </section>

        {/* Mock confirmation modal/box when MIDTRANS_SERVER_KEY is unset */}
        {pendingMockOrder && (
          <section className="mt-6 rounded-xl border border-gold/50 bg-panel p-6">
            <p className="text-sm font-semibold text-paper">
              Konfirmasi Simulasi Pembayaran ({pendingMockOrder.plan.name})
            </p>
            <p className="tabular-nums mt-1 text-xs text-silver-dim">
              Order ID: {pendingMockOrder.orderId} · Total: {formatIDR(pendingMockOrder.plan.price)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleMockConfirm("success")}
                className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold hover:opacity-90"
              >
                Simulasikan Berhasil
              </button>
              <button
                type="button"
                onClick={() => handleMockConfirm("failed")}
                className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-silver-dim hover:border-red hover:text-red"
              >
                Simulasikan Gagal
              </button>
            </div>
          </section>
        )}

        {/* Benefits Grid */}
        <section className="mt-10">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-silver-dim">
            Keuntungan VIP Pass
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFIT_CARDS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-xl border border-line bg-panel p-5">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold-text">
                  <Icon size={17} />
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-paper">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-silver-dim">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Plans Comparison */}
        <section className="mt-10">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-silver-dim">
            Pilih Paket Langganan
          </h2>

          {loading ? (
            <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="h-72 animate-pulse rounded-xl border border-line bg-panel" />
              <div className="h-72 animate-pulse rounded-xl border border-line bg-panel" />
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
              {plans.map((plan) => {
                const isYearly = plan.durationDays >= 365;
                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col rounded-xl border p-6 ${
                      isYearly
                        ? "border-gold/50 bg-panel"
                        : "border-line bg-panel"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl text-paper">{plan.name}</h3>
                        <p className="tabular-nums mt-1 text-xs text-silver-dim">
                          Masa aktif {plan.durationDays} hari
                        </p>
                      </div>
                      {isYearly && (
                        <span className="rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[11px] font-semibold text-gold-text">
                          Paling Hemat
                        </span>
                      )}
                    </div>

                    <div className="mt-5 flex items-baseline gap-1.5 border-b border-line pb-5">
                      <span className="tabular-nums font-display text-3xl text-paper">
                        {formatIDR(plan.price)}
                      </span>
                      <span className="text-xs text-silver-dim">
                        / {isYearly ? "tahun" : "bulan"}
                      </span>
                    </div>

                    <ul className="mt-5 flex-1 space-y-2.5 text-sm text-silver">
                      {plan.benefits.map((b) => (
                        <li key={b} className="flex items-start gap-2.5">
                          <Check size={15} className="mt-0.5 shrink-0 text-gold-text" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>

                    {session?.role === "customer" ? (
                      <button
                        type="button"
                        disabled={busyPlan === plan.id}
                        onClick={() => handleSubscribe(plan)}
                        className="mt-6 w-full rounded-lg bg-gold py-3 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {busyPlan === plan.id
                          ? "Memproses…"
                          : me.isVip
                            ? "Perpanjang Sekarang"
                            : "Berlangganan Sekarang"}
                      </button>
                    ) : (
                      <Link
                        href="/login?next=/vip-pass"
                        className="mt-6 block w-full rounded-lg border border-line bg-ink py-3 text-center text-sm font-semibold text-paper hover:border-gold/50"
                      >
                        Masuk untuk Berlangganan
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function VipPassPage() {
  return (
    <Suspense fallback={null}>
      <VipPassBody />
    </Suspense>
  );
}
