"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/store";

function timeAgo(iso) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function NotificationBell() {
  const { session } = useAuth();
  const { getNotificationsFor, markNotificationsRead } = useData();
  const [open, setOpen] = useState(false);

  if (!session) return null;

  const notifications = getNotificationsFor(session.email);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((v) => !v);
          if (unread > 0) markNotificationsRead(session.email).catch(() => {});
        }}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-panel text-silver transition-colors hover:bg-panel-raised hover:text-paper"
        aria-label="Notifikasi"
      >
        <Bell size={16} strokeWidth={1.8} />
        {unread > 0 && (
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-gold" />
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-panel">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-semibold text-paper">Notifikasi</p>
              {notifications.length > 0 && (
                <span className="tabular-nums text-xs text-silver-dim">{notifications.length}</span>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-line">
              {notifications.length === 0 && (
                <p className="px-4 py-8 text-center text-sm text-silver-dim">Belum ada notifikasi.</p>
              )}
              {notifications.map((n) => (
                <div key={n.id} className="px-4 py-3 transition-colors hover:bg-panel-raised/60">
                  <p className="text-sm leading-relaxed text-paper">{n.message}</p>
                  <p className="tabular-nums mt-1 text-[11px] text-silver-dim">{timeAgo(n.createdAt)}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
