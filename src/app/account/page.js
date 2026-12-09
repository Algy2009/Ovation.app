"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { formatDate, formatIDR } from "@/lib/format";
import PublicHeader from "@/components/PublicHeader";
import RequireRole from "@/components/RequireRole";
import EventCard from "@/components/EventCard";
import EventPoster from "@/components/EventPoster";
import { ChevronRight, CalendarDays, MapPin, Ticket } from "lucide-react";

const STATUS_LABEL = {
  pending: "Menunggu pembayaran",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
  failed: "Pembayaran gagal",
  paid: "Lunas",
  checked_in: "Sudah Check-in",
  refund_requested: "Refund diajukan",
  refunded: "Refund selesai",
  blocked: "Diblokir",
};

const STATUS_STYLE = {
  pending: "border border-gold/40 bg-gold/15 text-gold-text",
  expired: "bg-panel-raised text-silver-dim",
  cancelled: "bg-panel-raised text-silver-dim",
  failed: "border border-red/30 bg-red/10 text-red",
  paid: "border border-gold/40 bg-gold/15 text-gold-text",
  checked_in: "border border-gold bg-gold text-on-gold",
  refund_requested: "bg-panel-raised text-silver",
  refunded: "bg-panel-raised text-silver",
  blocked: "border border-red/30 bg-red/10 text-red",
};

const CANCELLED_GROUP = new Set(["expired", "cancelled", "failed", "blocked"]);
const PAID_GROUP = new Set(["paid", "checked_in", "refund_requested", "refunded"]);

function AccountBody() {
  const { session } = useAuth();
  const { getWishlistFor, loading: storeLoading } = useData();
  const [tab, setTab] = useState("orders");
  const [statusFilter, setStatusFilter] = useState("all");
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    if (!session?.email) return;
    let active = true;
    setHistoryLoading(true);
    fetch("/api/orders/history?mine=1&limit=100")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => {
        if (active) setHistory(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {
        if (active) setHistory([]);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.email]);

  const counts = useMemo(() => {
    return {
      all: history.length,
      paid: history.filter((o) => PAID_GROUP.has(o.status)).length,
      pending: history.filter((o) => o.status === "pending").length,
      cancelled_group: history.filter((o) => CANCELLED_GROUP.has(o.status)).length,
    };
  }, [history]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === "all") return history;
    if (statusFilter === "paid") return history.filter((o) => PAID_GROUP.has(o.status));
    if (statusFilter === "pending") return history.filter((o) => o.status === "pending");
    if (statusFilter === "cancelled_group") return history.filter((o) => CANCELLED_GROUP.has(o.status));
    return history;
  }, [history, statusFilter]);

  if (storeLoading) return null;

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
            { key: "orders", label: "Riwayat Tiket", count: history.length },
            { key: "wishlist", label: "Wishlist", count: wishlist.length },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                tab === t.key ? "bg-gold/15 text-gold-text" : "text-silver-dim hover:text-paper"
              }`}
            >
              <span>{t.label}</span>
              <span className="tabular-nums text-xs opacity-75">{t.count}</span>
            </button>
          ))}
        </div>

        {tab === "orders" && (
          <div className="mt-6">
            <div className="flex flex-wrap gap-2">
              {[
                { key: "all", label: "Semua", count: counts.all },
                { key: "paid", label: "Lunas / Aktif", count: counts.paid },
                { key: "pending", label: "Menunggu Pembayaran", count: counts.pending },
                { key: "cancelled_group", label: "Dibatalkan / Kedaluwarsa", count: counts.cancelled_group },
              ].map((f) => {
                const active = statusFilter === f.key;
                return (
                  <button
                    key={f.key}
                    onClick={() => setStatusFilter(f.key)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-gold/50 bg-gold/15 text-gold-text"
                        : "border-line bg-panel text-silver hover:border-silver-dim hover:text-paper"
                    }`}
                  >
                    <span>{f.label}</span>
                    <span className="tabular-nums opacity-75">{f.count}</span>
                  </button>
                );
              })}
            </div>

            {historyLoading ? (
              <div className="mt-5 space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-24 animate-pulse rounded-xl border border-line bg-panel" />
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="mt-5 rounded-xl border border-line bg-panel px-6 py-14 text-center">
                <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-panel-raised text-silver-dim">
                  <Ticket size={18} />
                </div>
                <p className="mt-3 text-sm font-medium text-paper">
                  {history.length === 0 ? "Belum ada riwayat pembelian tiket" : "Tidak ada tiket dengan status ini"}
                </p>
                <p className="mt-1 text-xs text-silver-dim">
                  {history.length === 0
                    ? "Tiket konser yang kamu pesan akan muncul di sini."
                    : "Coba pilih filter status lain untuk melihat tiketmu."}
                </p>
                {history.length === 0 && (
                  <Link
                    href="/"
                    className="mt-4 inline-block rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold hover:opacity-90"
                  >
                    Jelajahi event
                  </Link>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {filteredOrders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/account/tickets/${o.id}`}
                    className="group flex flex-col gap-4 rounded-xl border border-line bg-panel p-4 transition-colors hover:border-gold/50 sm:flex-row sm:items-center"
                  >
                    <div className="h-20 w-full shrink-0 overflow-hidden rounded-lg border border-line bg-panel-raised sm:w-28">
                      {o.event ? (
                        <EventPoster event={o.event} className="h-full w-full" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-silver-dim">
                          <Ticket size={20} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[o.status]}`}
                        >
                          {STATUS_LABEL[o.status] ?? o.status}
                        </span>
                        <span className="tabular-nums font-mono text-[11px] text-silver-dim">{o.id}</span>
                      </div>

                      <h3 className="mt-1.5 truncate text-base font-semibold text-paper transition-colors group-hover:text-gold-text">
                        {o.event?.name ?? "Event"}
                      </h3>

                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-silver-dim">
                        <span className="tabular-nums inline-flex items-center gap-1">
                          <CalendarDays size={12} />
                          {formatDate(o.event?.date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} />
                          {o.event ? `${o.event.venue}, ${o.event.city}` : "—"}
                        </span>
                      </div>

                      <p className="tabular-nums mt-1.5 text-xs font-medium text-silver">
                        {o.category?.name ?? "Tiket"} · {o.qty} tiket
                        {o.seats?.length > 0 ? ` · Bangku ${o.seats.join(", ")}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-line pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <p className="tabular-nums text-base font-semibold text-paper">
                        {formatIDR(o.total)}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-gold-text">
                        {PAID_GROUP.has(o.status) ? "Lihat E-Tiket" : "Detail Pesanan"}
                        <ChevronRight size={14} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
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
