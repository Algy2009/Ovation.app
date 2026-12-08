"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useData } from "@/lib/store";
import PublicHeader from "@/components/PublicHeader";
import { Users } from "lucide-react";

const TOTAL_MS = 6000;

function QueueBody() {
  const { id } = useParams();
  const router = useRouter();
  const params = useSearchParams();
  const { getEvent, loading } = useData();
  const [elapsed, setElapsed] = useState(0);
  const [position, setPosition] = useState(238);

  const next = params.get("next") || `/events/${id}`;

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const t = Date.now() - start;
      setElapsed(t);
      setPosition((p) => Math.max(0, p - Math.ceil(Math.random() * 18)));
      if (t >= TOTAL_MS) {
        clearInterval(timer);
        router.replace(next);
      }
    }, 350);
    return () => clearInterval(timer);
  }, [next, router]);

  if (loading) return null;
  const event = getEvent(id);
  const pct = Math.min(100, Math.round((elapsed / TOTAL_MS) * 100));

  return (
    <div className="min-h-screen bg-ink text-paper">
      <PublicHeader />
      <main className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center">
        <div className="w-full rounded-xl border border-line bg-panel p-8">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-gold/30 bg-gold/15 text-gold-text">
            <Users size={22} />
          </div>
          <h1 className="mt-5 font-display text-2xl tracking-tight text-paper">
            Kamu sedang dalam antrian
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-silver-dim">
            Permintaan tinggi untuk <span className="font-medium text-paper">{event?.name ?? "event ini"}</span>. Mohon tunggu, jangan tutup halaman ini.
          </p>

          <div className="mt-8 w-full">
            <div className="h-2 w-full overflow-hidden rounded-full bg-panel-raised">
              <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="tabular-nums mt-3 flex items-center justify-between text-xs font-medium text-silver-dim">
              <span>Posisi kamu: ~{Math.max(1, position)}</span>
              <span className="text-paper">{pct}%</span>
            </div>
          </div>

          <p className="mt-6 text-xs text-silver-dim">
            Kamu akan otomatis diarahkan ke halaman pembelian saat tiba giliranmu.
          </p>
        </div>
      </main>
    </div>
  );
}

export default function QueuePage() {
  return (
    <Suspense fallback={null}>
      <QueueBody />
    </Suspense>
  );
}
