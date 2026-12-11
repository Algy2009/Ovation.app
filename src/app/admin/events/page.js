"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useData } from "@/lib/store";
import { formatDate } from "@/lib/format";
import QuotaBar from "@/components/QuotaBar";
import { Search, PlusCircle } from "lucide-react";

const FILTERS = [
  { key: "all", label: "Semua" },
  { key: "draft", label: "Draf" },
  { key: "pending_approval", label: "Menunggu Persetujuan" },
  { key: "published", label: "Tayang" },
  { key: "rejected", label: "Ditolak" },
  { key: "cancelled", label: "Gagal Tayang" },
];

const STATUS_META = {
  draft: { label: "Draf", cls: "bg-panel-raised text-silver-dim" },
  pending_approval: { label: "Menunggu Persetujuan", cls: "border border-gold/40 bg-gold/10 text-gold-text" },
  published: { label: "Tayang", cls: "border border-gold/40 bg-gold/15 text-gold-text" },
  rejected: { label: "Ditolak", cls: "border border-red/40 bg-red/10 text-red" },
  cancelled: { label: "Gagal Tayang", cls: "border border-red/40 bg-red/10 text-red" },
};

export default function EventsPage() {
  const { events, loading } = useData();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() => {
    return events.filter((e) => {
      const matchesFilter = filter === "all" || e.status === filter;
      const matchesQuery = `${e.name} ${e.venue} ${e.city}`
        .toLowerCase()
        .includes(query.toLowerCase());
      return matchesFilter && matchesQuery;
    });
  }, [events, query, filter]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl tracking-tight text-paper">Event & tiket</h1>
          <p className="mt-1 text-sm text-silver-dim">
            Kelola daftar event, kategori tiket, dan status persetujuan Superadmin.
          </p>
        </div>
        <Link
          href="/admin/events/new"
          className="flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90"
        >
          <PlusCircle size={16} />
          Event baru
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-line bg-panel px-3 py-2 focus-within:border-gold">
          <Search size={16} className="text-silver-dim" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama event, venue, atau kota"
            className="w-full bg-transparent text-sm text-paper placeholder:text-silver-dim focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-md border border-line bg-panel p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                filter === f.key
                  ? "bg-gold/15 text-gold-text"
                  : "text-silver-dim hover:text-paper"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 divide-y divide-line rounded-xl border border-line bg-panel">
        {!loading && filtered.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-silver-dim">
            Tidak ada event yang cocok dengan pencarian.
          </p>
        )}
        {filtered.map((e) => {
          const sold = e.categories.reduce((n, c) => n + c.sold, 0);
          const quota = e.categories.reduce((n, c) => n + c.quota, 0);
          const meta = STATUS_META[e.status] || STATUS_META.draft;
          return (
            <Link
              key={e.id}
              href={`/admin/events/${e.id}`}
              className="flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-panel-raised/60 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-paper">{e.name}</p>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.cls}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-silver-dim">
                  {e.venue}, {e.city} · {formatDate(e.date)} · {e.genre}
                </p>
                {e.status === "rejected" && e.rejectionReason && (
                  <p className="mt-1 truncate text-xs text-red">Alasan ditolak: {e.rejectionReason}</p>
                )}
              </div>
              <p className="tabular-nums w-24 shrink-0 text-right text-xs text-silver-dim">
                {e.categories.length} kategori
              </p>
              <QuotaBar sold={sold} quota={quota || 1} className="w-full shrink-0 sm:w-40" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
