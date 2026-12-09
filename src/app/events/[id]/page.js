"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { formatDate, formatIDR } from "@/lib/format";
import PublicHeader from "@/components/PublicHeader";
import EventPoster from "@/components/EventPoster";
import { ArrowLeft, Heart, MapPin, CalendarDays, Users, Clock, Crown } from "lucide-react";

function isPresaleWindow(presaleStartAt) {
  if (!presaleStartAt) return false;
  const start = new Date(presaleStartAt).getTime();
  if (Number.isNaN(start)) return false;
  const now = Date.now();
  return now >= start && now < start + 24 * 60 * 60 * 1000;
}

export default function EventDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { getEvent, isWishlisted, toggleWishlist, loading } = useData();
  const { session } = useAuth();
  const [isVip, setIsVip] = useState(false);

  useEffect(() => {
    if (session?.role !== "customer") return;
    fetch("/api/subscriptions/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setIsVip(Boolean(d.isVip));
      })
      .catch(() => {});
  }, [session?.role]);

  if (loading) {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <PublicHeader />
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="h-64 w-full animate-pulse rounded-xl bg-panel" />
        </div>
      </div>
    );
  }

  const event = getEvent(id);
  if (!event || event.status !== "published") {
    return (
      <div className="min-h-screen bg-ink text-paper">
        <PublicHeader />
        <div className="mx-auto max-w-6xl px-6 py-20 text-center">
          <p className="text-base font-medium text-paper">Event tidak ditemukan.</p>
          <p className="mt-1 text-sm text-silver-dim">Event mungkin sudah berakhir atau belum dipublikasikan.</p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium text-paper hover:bg-panel-raised"
          >
            <ArrowLeft size={14} /> Kembali ke beranda
          </Link>
        </div>
      </div>
    );
  }

  const wished = session?.role === "customer" && isWishlisted(session.email, event.id);
  const presaleLocked = isPresaleWindow(event.presaleStartAt) && !isVip;

  function handleWishlist() {
    if (!session || session.role !== "customer") {
      router.push(`/login?next=${encodeURIComponent(`/events/${event.id}`)}`);
      return;
    }
    toggleWishlist(session.email, event.id).catch(() => {});
  }

  function handleBuy(categoryId) {
    if (!session || session.role !== "customer") {
      router.push(`/login?next=${encodeURIComponent(`/events/${event.id}/checkout?category=${categoryId}`)}`);
      return;
    }
    const target = `/events/${event.id}/checkout?category=${categoryId}`;
    router.push(event.highDemand ? `/events/${event.id}/queue?next=${encodeURIComponent(target)}` : target);
  }

  return (
    <div className="min-h-screen bg-ink text-paper">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-6 py-8 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-silver-dim transition-colors hover:text-paper"
        >
          <ArrowLeft size={15} /> Cari event lain
        </Link>

        <div className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_400px]">
          <div>
            <EventPoster
              event={event}
              className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-line"
            />

            <div className="mt-7 flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-md border border-gold/30 bg-gold/15 px-2.5 py-0.5 text-xs font-medium text-gold-text">
                  {event.genre}
                </span>
                <h1 className="mt-3 font-display text-3xl leading-[1.05] tracking-tight text-paper sm:text-4xl">
                  {event.name}
                </h1>
              </div>

              <button
                onClick={handleWishlist}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                  wished
                    ? "border-gold/50 bg-gold/15 text-gold-text"
                    : "border-line bg-panel text-silver hover:border-gold/50 hover:text-paper"
                }`}
              >
                <Heart size={15} className={wished ? "fill-gold text-gold" : ""} />
                <span>{wished ? "Tersimpan" : "Simpan"}</span>
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-line bg-panel p-5 sm:grid-cols-3">
              <div className="flex items-start gap-3">
                <CalendarDays size={16} className="mt-0.5 shrink-0 text-gold-text" />
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-silver-dim">Tanggal & Waktu</p>
                  <p className="tabular-nums mt-0.5 text-sm font-medium text-paper">
                    {formatDate(event.date)}
                    {event.time ? `, ${event.time}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin size={16} className="mt-0.5 shrink-0 text-gold-text" />
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-silver-dim">Lokasi</p>
                  <p className="mt-0.5 text-sm font-medium text-paper">{event.venue}</p>
                  <p className="text-xs text-silver-dim">{event.city}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users size={16} className="mt-0.5 shrink-0 text-gold-text" />
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-silver-dim">Batas Pembelian</p>
                  <p className="tabular-nums mt-0.5 text-sm font-medium text-paper">
                    Maks. {event.purchaseLimit} tiket
                  </p>
                  <p className="text-xs text-silver-dim">per transaksi</p>
                </div>
              </div>
            </div>

            {event.description && (
              <div className="mt-8 border-t border-line pt-6">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-silver-dim">
                  Tentang Event
                </h2>
                <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-silver">
                  {event.description}
                </p>
              </div>
            )}
          </div>

          <aside className="rounded-xl border border-line bg-panel p-6 lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg tracking-tight text-paper">Pilih Kategori Tiket</h2>
              <span className="tabular-nums text-xs text-silver-dim">{event.categories.length} kategori</span>
            </div>

            {event.highDemand && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-gold/30 bg-gold/10 px-3 py-2.5 text-xs text-gold-text">
                <Clock size={14} className="mt-0.5 shrink-0" />
                <span>Event ini menggunakan antrian virtual saat checkout karena permintaan tinggi.</span>
              </div>
            )}

            {presaleLocked && (
              <div className="mt-3 rounded-xl border border-gold/40 bg-gold/10 p-3.5 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-gold-text">
                  <Crown size={14} /> Akses Awal Khusus VIP Pass
                </p>
                <p className="mt-1 text-silver">
                  Event ini sedang dalam masa Pre-Sale khusus member VIP Pass.
                </p>
                <Link
                  href="/vip-pass"
                  className="mt-2.5 inline-block rounded-lg bg-gold px-3 py-1.5 text-xs font-semibold text-on-gold hover:opacity-90"
                >
                  Aktifkan VIP Pass
                </Link>
              </div>
            )}

            <div className="mt-5 space-y-3">
              {event.categories.map((c) => {
                const remaining = c.quota - c.sold;
                const soldOut = remaining <= 0;
                const lowStock = !soldOut && remaining <= Math.max(10, Math.round(c.quota * 0.15));
                return (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      soldOut
                        ? "border-line bg-panel-raised/50 opacity-70"
                        : "border-line bg-ink hover:border-gold/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-paper">{c.name}</p>
                        <p className="tabular-nums mt-1 text-xs text-silver-dim">
                          {soldOut ? (
                            <span className="text-red">Habis terjual</span>
                          ) : lowStock ? (
                            <span className="font-medium text-gold-text">
                              Tersisa {remaining.toLocaleString("id-ID")} tiket
                            </span>
                          ) : (
                            `Tersisa ${remaining.toLocaleString("id-ID")} tiket`
                          )}
                        </p>
                      </div>
                      <p className="tabular-nums shrink-0 text-base font-semibold text-paper">
                        {formatIDR(c.price)}
                      </p>
                    </div>

                    <button
                      disabled={soldOut || presaleLocked}
                      onClick={() => handleBuy(c.id)}
                      className="mt-4 w-full rounded-lg bg-gold py-2.5 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-panel-raised disabled:text-silver-dim"
                    >
                      {soldOut ? "Tiket habis" : presaleLocked ? "Khusus VIP Pre-Sale" : "Pilih & Beli Tiket"}
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
