"use client";

import { useState } from "react";
import Link from "next/link";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { formatDate, formatIDR } from "@/lib/format";
import { parseSeats } from "@/lib/seats";
import PublicHeader from "@/components/PublicHeader";
import RequireRole from "@/components/RequireRole";
import EventCard from "@/components/EventCard";
import { Ticket, ChevronRight } from "lucide-react";

const STATUS_LABEL = {
  pending: "Menunggu pembayaran",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
  failed: "Pembayaran gagal",
  paid: "Lunas",
  refund_requested: "Refund diajukan",
  refunded: "Refund selesai",
  blocked: "Diblokir",
};
const STATUS_STYLE = {
  pending: "border border-gold/30 bg-gold/15 text-gold-text",
  expired: "bg-panel-raised text-silver-dim",
  cancelled: "bg-panel-raised text-silver-dim",
  failed: "border border-red/30 bg-red/10 text-red",
  paid: "border border-gold/30 bg-gold/15 text-gold-text",
  refund_requested: "bg-panel-raised text-silver",
  refunded: "bg-panel-raised text-silver",
  blocked: "border border-red/30 bg-red/10 text-red",
};

function AccountBody() {
  const { session } = useAuth();
  const { getOrdersFor, getWishlistFor, getEvent, loading } = useData();
  const [tab, setTab] = useState("orders");

  if (loading) return null;

  const orders = getOrdersFor(session.email);
  const wishlist = getWishlistFor(session.email);

  return (
    <div className="min-h-screen bg-ink text-paper">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="border-b border-line pb-6">
          <h1 className="font-display text-3xl tracking-tight text-paper">Akun saya</h1>
          <p className="mt-1.5 text-sm text-silver-dim">
            {session.name} · {session.email}
          </p>
        </div>

        <div className="mt-6 flex w-fit gap-1 rounded-xl border border-line bg-panel p-1">
          {[
            { key: "orders", label: "Riwayat transaksi", count: orders.length },
            { key: "wishlist", label: "Wishlist", count: wishlist.length },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                tab === t.key
                  ? "bg-gold/15 text-gold-text"
                  : "text-silver-dim hover:text-paper"
              }`}
            >
              <span>{t.label}</span>
              <span className="tabular-nums text-xs opacity-75">{t.count}</span>
            </button>
          ))}
        </div>

        {tab === "orders" && (
          <div className="mt-6 divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
            {orders.length === 0 && (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-medium text-paper">Belum ada transaksi</p>
                <p className="mt-1 text-xs text-silver-dim">
                  Tiket konser yang kamu pesan akan muncul di sini.
                </p>
                <Link
                  href="/"
                  className="mt-4 inline-block rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold hover:opacity-90"
                >
                  Jelajahi event
                </Link>
              </div>
            )}
            {orders.map((o) => {
              const event = getEvent(o.eventId);
              const seats = parseSeats(o.seats);
              return (
                <Link
                  key={o.id}
                  href={`/account/tickets/${o.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-panel-raised"
                >
                  <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold-text">
                    <Ticket size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-paper">{event?.name}</p>
                    <p className="tabular-nums mt-0.5 text-xs text-silver-dim">
                      {o.qty} tiket{seats.length > 0 ? ` (${seats.join(", ")})` : ""} · {formatDate(event?.date)} · {formatIDR(o.total)}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[o.status]}`}>
                    {STATUS_LABEL[o.status]}
                  </span>
                  <ChevronRight size={15} className="shrink-0 text-silver-dim" />
                </Link>
              );
            })}
          </div>
        )}

        {tab === "wishlist" && (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {wishlist.length === 0 && (
              <p className="col-span-full rounded-xl border border-line bg-panel py-14 text-center text-sm text-silver-dim">
                Belum ada event yang disimpan.
              </p>
            )}
            {wishlist.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function AccountPage() {
  return (
    <RequireRole roles={["customer"]}>
      <AccountBody />
    </RequireRole>
  );
}
