"use client";

import { useMemo, useState } from "react";
import { useData } from "@/lib/store";
import { GENRES } from "@/lib/data";
import PublicHeader from "@/components/PublicHeader";
import EventCard from "@/components/EventCard";
import { Search, X } from "lucide-react";

export default function HomePage() {
  const { events, loading } = useData();
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("Semua");

  const published = useMemo(() => events.filter((e) => e.status === "published"), [events]);

  const filtered = useMemo(() => {
    return published.filter((e) => {
      const matchesGenre = genre === "Semua" || e.genre === genre;
      const matchesQuery = `${e.name} ${e.venue} ${e.city}`.toLowerCase().includes(query.toLowerCase());
      return matchesGenre && matchesQuery;
    });
  }, [published, query, genre]);

  return (
    <div className="min-h-screen bg-ink text-paper">
      <PublicHeader />

      <section className="border-b border-line bg-panel px-6 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold-text">
            Tiket Konser Resmi
          </p>
          <h1 className="mt-3 max-w-2xl font-display text-4xl leading-[0.98] tracking-tight text-paper sm:text-5xl">
            Cari & pesan tiket konser favoritmu.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-silver">
            Tanpa antre panjang, tanpa calo — temukan jadwal konser terbaru dan pesan tiket resmi dari satu tempat.
          </p>

          <div className="mt-8 flex max-w-xl items-center gap-3 rounded-xl border border-line bg-ink px-4 py-3 transition-colors focus-within:border-gold">
            <Search size={18} className="shrink-0 text-silver-dim" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama event, venue, atau kota..."
              className="w-full bg-transparent text-sm text-paper placeholder:text-silver-dim focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian"
                className="rounded-md p-1 text-silver-dim hover:bg-panel-raised hover:text-paper"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {["Semua", ...GENRES].map((g) => {
              const active = genre === g;
              return (
                <button
                  key={g}
                  onClick={() => setGenre(g)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-gold/50 bg-gold/15 text-gold-text"
                      : "border-line bg-panel text-silver hover:border-silver-dim hover:text-paper"
                  }`}
                >
                  {g}
                </button>
              );
            })}
          </div>

          {!loading && (
            <p className="tabular-nums text-xs font-medium text-silver-dim">
              Menampilkan {filtered.length} dari {published.length} event
            </p>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {loading &&
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border border-line bg-panel"
              >
                <div className="aspect-[4/3] w-full animate-pulse bg-panel-raised" />
                <div className="space-y-2.5 p-4">
                  <div className="h-3 w-24 animate-pulse rounded bg-panel-raised" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-panel-raised" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-panel-raised" />
                </div>
              </div>
            ))}

          {!loading && filtered.length === 0 && (
            <div className="col-span-full rounded-xl border border-line bg-panel px-6 py-16 text-center">
              <p className="text-sm font-medium text-paper">Tidak ada event yang cocok</p>
              <p className="mt-1 text-xs text-silver-dim">
                Coba gunakan kata kunci lain atau pilih kategori genre yang berbeda.
              </p>
              {(query || genre !== "Semua") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setGenre("Semua");
                  }}
                  className="mt-4 rounded-lg border border-line px-3.5 py-2 text-xs font-medium text-paper transition-colors hover:bg-panel-raised"
                >
                  Reset filter
                </button>
              )}
            </div>
          )}

          {filtered.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      </main>
    </div>
  );
}
