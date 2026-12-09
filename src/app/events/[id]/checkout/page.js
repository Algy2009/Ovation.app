"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { formatDate, formatIDR } from "@/lib/format";
import { calculateAdminFee } from "@/lib/fees";
import PublicHeader from "@/components/PublicHeader";
import RequireRole from "@/components/RequireRole";
import SeatPicker from "@/components/SeatPicker";
import { ArrowLeft, Minus, Plus, CreditCard, Check, ShieldCheck, Armchair, Crown } from "lucide-react";

function CheckoutBody() {
  const { id } = useParams();
  const params = useSearchParams();
  const router = useRouter();
  const { getEvent, createOrder, loading } = useData();
  const { session } = useAuth();

  const event = getEvent(id);
  const initialCategoryId = params.get("category") || event?.categories[0]?.id;
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [qty, setQty] = useState(1);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [takenSeats, setTakenSeats] = useState([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  const category = useMemo(() => event?.categories.find((c) => c.id === categoryId), [event, categoryId]);

  useEffect(() => {
    if (session?.role !== "customer") return;
    fetch("/api/subscriptions/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setIsVip(Boolean(d.isVip));
      })
      .catch(() => {});
  }, [session?.role]);

  // Keep categoryId synced if event finishes loading after initial mount.
  useEffect(() => {
    if (!categoryId && event?.categories[0]?.id) {
      setCategoryId(params.get("category") || event.categories[0].id);
    }
  }, [categoryId, event, params]);

  // Fetch taken seats for the active category.
  useEffect(() => {
    if (!event?.id || !categoryId) return;
    let active = true;
    setLoadingSeats(true);
    fetch(`/api/events/${event.id}/seats?categoryId=${encodeURIComponent(categoryId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setTakenSeats(Array.isArray(d.takenSeats) ? d.takenSeats : []);
      })
      .catch(() => {
        if (active) setTakenSeats([]);
      })
      .finally(() => {
        if (active) setLoadingSeats(false);
      });
    return () => {
      active = false;
    };
  }, [event?.id, categoryId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <PublicHeader />
        <p className="p-10 text-sm text-silver-dim">Memuat data…</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <PublicHeader />
        <p className="p-10 text-sm text-silver-dim">Event tidak ditemukan.</p>
      </div>
    );
  }

  const remaining = category ? category.quota - category.sold : 0;
  const effectiveLimit = Math.min(event.purchaseLimit || 4, isVip ? 4 : 2);
  const maxQty = Math.max(0, Math.min(effectiveLimit, remaining));
  const subtotal = category ? category.price * qty : 0;
  const adminFee = isVip ? 0 : calculateAdminFee(subtotal);
  const total = subtotal + adminFee;
  const seatsReady = selectedSeats.length === qty;

  function handleChangeQty(nextQty) {
    setQty(nextQty);
    setSelectedSeats((prev) => prev.slice(0, nextQty));
  }

  function handleToggleSeat(code) {
    setError("");
    setSelectedSeats((prev) => {
      if (prev.includes(code)) return prev.filter((s) => s !== code);
      if (prev.length >= qty) return prev;
      return [...prev, code];
    });
  }

  async function handlePay() {
    if (!category || qty < 1 || !seatsReady) return;
    setError("");
    setPlacing(true);
    try {
      const orderId = await createOrder({
        eventId: event.id,
        categoryId: category.id,
        qty,
        seats: selectedSeats,
      });
      router.push(`/account/tickets/${orderId}`);
    } catch (err) {
      setError(err.message);
      setPlacing(false);
    }
  }

  return (
    <div className="min-h-screen bg-ink text-paper">
      <PublicHeader />

      <main className="mx-auto max-w-5xl px-6 py-8 pb-16">
        <Link
          href={`/events/${event.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-silver-dim transition-colors hover:text-paper"
        >
          <ArrowLeft size={15} /> Kembali ke detail event
        </Link>

        <div className="mt-5 border-b border-line pb-6">
          <h1 className="font-display text-3xl tracking-tight text-paper">Checkout</h1>
          <p className="tabular-nums mt-1.5 text-sm text-silver-dim">
            {event.name} · {event.venue}, {event.city} · {formatDate(event.date)}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            {/* Step 1: Category */}
            <section className="rounded-xl border border-line bg-panel p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-paper">1. Pilih Kategori Tiket</h2>
                <span className="text-xs text-silver-dim">Belum termasuk biaya admin</span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {event.categories.map((c) => {
                  const left = c.quota - c.sold;
                  const selected = categoryId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={left <= 0}
                      onClick={() => {
                        setCategoryId(c.id);
                        setQty(1);
                        setSelectedSeats([]);
                      }}
                      className={`relative rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        selected
                          ? "border-gold bg-gold/10"
                          : "border-line bg-ink hover:border-silver-dim"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-paper">{c.name}</p>
                        {selected && (
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold text-on-gold">
                            <Check size={12} strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                      <p className="tabular-nums mt-2 text-base font-semibold text-paper">
                        {formatIDR(c.price)}
                      </p>
                      <p className="tabular-nums mt-1 text-xs text-silver-dim">
                        {left > 0 ? `Tersisa ${left.toLocaleString("id-ID")} tiket` : "Habis"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Quantity */}
            <section className="rounded-xl border border-line bg-panel p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-paper">2. Jumlah Tiket</h2>
                  <p className="tabular-nums mt-1 text-xs text-silver-dim">
                    Maksimal {effectiveLimit} tiket per transaksi {isVip ? "(VIP Pass)" : "(Regular · maks 4 untuk VIP)"}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleChangeQty(Math.max(1, qty - 1))}
                    disabled={qty <= 1}
                    aria-label="Kurangi jumlah tiket"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-ink text-paper transition-colors hover:border-gold disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Minus size={15} />
                  </button>
                  <span className="tabular-nums w-8 text-center font-display text-xl text-paper">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleChangeQty(Math.min(maxQty, qty + 1))}
                    disabled={qty >= maxQty}
                    aria-label="Tambah jumlah tiket"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-ink text-paper transition-colors hover:border-gold disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            </section>

            {/* Step 3: Venue Seat Selection */}
            {category && (
              <section className="rounded-xl border border-line bg-panel p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-paper">
                      <Armchair size={16} className="text-gold-text" />
                      3. Pilih Bangku Venue ({category.name})
                    </h2>
                    <p className="mt-1 text-xs text-silver-dim">
                      {event.venue} · Klik bangku yang tersedia sesuai jumlah tiket.
                    </p>
                  </div>
                  <span
                    className={`tabular-nums rounded-full px-2.5 py-1 text-xs font-medium ${
                      seatsReady
                        ? "border border-gold/40 bg-gold/15 text-gold-text"
                        : "bg-panel-raised text-silver-dim"
                    }`}
                  >
                    {selectedSeats.length} / {qty} dipilih
                  </span>
                </div>

                <SeatPicker
                  quota={category.quota}
                  takenSeats={takenSeats}
                  selectedSeats={selectedSeats}
                  maxSelect={qty}
                  loading={loadingSeats}
                  onToggle={handleToggleSeat}
                />
              </section>
            )}
          </div>

          {/* Sticky Order Summary */}
          <aside className="rounded-xl border border-line bg-panel p-6 lg:sticky lg:top-24">
            <h2 className="font-display text-lg tracking-tight text-paper">Ringkasan Pesanan</h2>

            {isVip && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-gold/40 bg-gold/15 px-3 py-2 text-xs font-semibold text-gold-text">
                <Crown size={14} className="shrink-0" />
                <span>VIP Pass Active — Gratis Biaya Admin</span>
              </div>
            )}

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="text-silver-dim">Pembeli</span>
                <span className="text-right font-medium text-paper">
                  {session.name}
                  <span className="block text-xs font-normal text-silver-dim">{session.email}</span>
                </span>
              </div>

              <div className="flex items-start justify-between gap-3 border-t border-line pt-3">
                <span className="text-silver-dim">Nomor bangku</span>
                <span className="tabular-nums text-right font-medium text-paper">
                  {selectedSeats.length > 0 ? selectedSeats.join(", ") : "Belum dipilih"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <span className="text-silver">
                  {category?.name} <span className="tabular-nums text-silver-dim">× {qty}</span>
                </span>
                <span className="tabular-nums font-medium text-paper">{formatIDR(subtotal)}</span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-silver-dim">
                  {isVip ? "Biaya admin (VIP Pass)" : "Biaya admin (5%)"}
                </span>
                <span className={`tabular-nums font-medium ${isVip ? "text-gold-text" : "text-paper"}`}>
                  {isVip ? "Rp 0 (Gratis)" : formatIDR(adminFee)}
                </span>
              </div>

              <div className="flex items-baseline justify-between border-t border-line pt-4">
                <span className="font-semibold text-paper">Total bayar</span>
                <span className="tabular-nums font-display text-2xl text-gold-text">
                  {formatIDR(total)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-lg border border-line bg-ink px-3.5 py-3 text-xs leading-relaxed text-silver-dim">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-gold-text" />
              <span>
                Bangku & tiket ditahan selama 15 menit. Selesaikan pembayaran di langkah berikutnya, atau pesanan dibatalkan otomatis.
              </span>
            </div>

            {!seatsReady && (
              <p className="mt-4 text-center text-xs font-medium text-gold-text">
                Pilih {qty - selectedSeats.length} bangku lagi untuk melanjutkan pembayaran.
              </p>
            )}

            {error && (
              <p className="mt-4 rounded-lg border border-red/30 bg-red/10 px-3.5 py-2.5 text-sm text-red">
                {error}
              </p>
            )}

            <button
              onClick={handlePay}
              disabled={!category || qty < 1 || !seatsReady || placing}
              className="tabular-nums mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-gold py-3 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CreditCard size={16} />
              {placing ? "Memproses…" : `Lanjut bayar · ${formatIDR(total)}`}
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <RequireRole roles={["customer"]}>
      <Suspense fallback={null}>
        <CheckoutBody />
      </Suspense>
    </RequireRole>
  );
}
