"use client";

import Link from "next/link";
import { Heart, MapPin, CalendarDays } from "lucide-react";
import EventPoster from "./EventPoster";
import { formatDate, formatIDR } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";

export default function EventCard({ event }) {
  const { session } = useAuth();
  const { isWishlisted, toggleWishlist } = useData();
  const lowestPrice = event.categories.reduce(
    (min, c) => (c.price < min ? c.price : min),
    event.categories[0]?.price ?? 0
  );
  const soldOut = event.categories.length > 0 && event.categories.every((c) => c.sold >= c.quota);
  const wished = session?.role === "customer" && isWishlisted(session.email, event.id);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-panel transition-colors hover:border-gold/50">
      <Link href={`/events/${event.id}`} className="relative block overflow-hidden bg-panel-raised">
        <EventPoster
          event={event}
          className="aspect-[4/3] w-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        {event.genre && (
          <span className="absolute left-3 top-3 rounded-md border border-white/15 bg-[#16191e]/85 px-2 py-0.5 text-[11px] font-medium tracking-wide text-[#f4f4f5]">
            {event.genre}
          </span>
        )}
      </Link>

      {session?.role === "customer" && (
        <button
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(session.email, event.id).catch(() => {});
          }}
          aria-label={wished ? "Hapus dari wishlist" : "Simpan ke wishlist"}
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#16191e]/85 text-[#f4f4f5] transition-colors hover:border-gold/60"
        >
          <Heart size={14} className={wished ? "fill-gold text-gold" : "text-[#f4f4f5]"} />
        </button>
      )}

      <Link href={`/events/${event.id}`} className="flex flex-1 flex-col p-4">
        <p className="tabular-nums flex items-center gap-1.5 text-xs font-medium text-gold-text">
          <CalendarDays size={12} className="shrink-0" />
          <span>{formatDate(event.date)}</span>
        </p>

        <h3 className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug tracking-tight text-paper transition-colors group-hover:text-gold-text">
          {event.name}
        </h3>

        <p className="mt-1.5 flex items-center gap-1.5 truncate text-xs text-silver-dim">
          <MapPin size={12} className="shrink-0" />
          <span className="truncate">
            {event.venue}, {event.city}
          </span>
        </p>

        <div className="mt-auto flex items-baseline justify-between border-t border-line pt-3.5 mt-4">
          {soldOut ? (
            <span className="rounded-md bg-red/10 px-2 py-0.5 text-xs font-medium text-red">
              Tiket habis
            </span>
          ) : (
            <>
              <span className="text-[11px] font-medium uppercase tracking-wider text-silver-dim">
                Mulai dari
              </span>
              <span className="tabular-nums text-sm font-semibold text-paper">
                {formatIDR(lowestPrice)}
              </span>
            </>
          )}
        </div>
      </Link>
    </article>
  );
}
