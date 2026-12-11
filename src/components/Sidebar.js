"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Ticket,
  PlusCircle,
  LineChart,
  Wallet,
  ShieldCheck,
  CheckSquare,
  Headset,
  RotateCcw,
  Receipt,
  Crown,
  ScanLine,
  Landmark,
  LogOut,
  Globe,
} from "lucide-react";
import Mark from "./Mark";
import ThemeToggle from "./ThemeToggle";
import { useAuth } from "@/lib/auth";

const ADMIN_NAV = [
  { href: "/admin", label: "Ringkasan", icon: LayoutGrid, exact: true },
  { href: "/admin/events", label: "Event & Tiket", icon: Ticket },
  { href: "/admin/checkin", label: "Scan Check-in", icon: ScanLine },
  { href: "/admin/orders", label: "Riwayat Pemesanan", icon: Receipt },
  { href: "/admin/subscriptions", label: "Langganan VIP", icon: Crown },
  { href: "/admin/analytics", label: "Analitik Penjualan", icon: LineChart },
  { href: "/admin/reconciliation", label: "Rekonsiliasi", icon: Wallet },
];

const SUPERADMIN_NAV = [
  { href: "/superadmin", label: "Ringkasan", icon: LayoutGrid, exact: true },
  { href: "/superadmin/events", label: "Persetujuan Event", icon: CheckSquare, badgeKey: "pendingEvents" },
  { href: "/superadmin/organizers", label: "Event Organizer", icon: ShieldCheck },
  { href: "/superadmin/orders", label: "Riwayat Pemesanan", icon: Receipt },
  { href: "/superadmin/subscriptions", label: "Langganan VIP", icon: Crown },
  { href: "/superadmin/withdrawals", label: "Penarikan Dana", icon: Landmark },
  { href: "/superadmin/support", label: "Customer Service", icon: Headset },
  { href: "/superadmin/refunds", label: "Refund & Komplain", icon: RotateCcw },
];

export default function Sidebar({ section = "admin" }) {
  const pathname = usePathname();
  const { session, logout } = useAuth();
  const [pendingEvents, setPendingEvents] = useState(0);
  const nav = section === "superadmin" ? SUPERADMIN_NAV : ADMIN_NAV;

  useEffect(() => {
    if (section !== "superadmin") return;
    fetch("/api/superadmin/events")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setPendingEvents(Number(d.pendingCount ?? 0));
      })
      .catch(() => {});
  }, [section, pathname]);

  function handleLogout() {
    logout();
  }

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-line bg-panel">
      <div className="flex items-center justify-between border-b border-line px-5 py-5">
        <div className="flex items-center gap-2.5">
          <Mark className="h-5 w-8 text-gold" />
          <div>
            <p className="font-display text-base leading-none tracking-tight text-paper">OVATION</p>
            <p className="mt-1 text-[11px] font-medium text-silver-dim">
              {section === "superadmin" ? "Super Admin" : "Admin Console"}
            </p>
          </div>
        </div>
        <ThemeToggle className="h-8 w-8" />
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
        {nav.map(({ href, label, icon: Icon, exact, badgeKey }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          const badge = badgeKey === "pendingEvents" ? pendingEvents : 0;
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-gold/15 text-gold-text"
                  : "text-silver hover:bg-panel-raised hover:text-paper"
              }`}
            >
              <Icon size={16} strokeWidth={1.9} className={active ? "text-gold-text" : "text-silver-dim"} />
              <span className="flex-1 truncate">{label}</span>
              {badge > 0 && (
                <span className="tabular-nums rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-bold text-on-gold">
                  {badge}
                </span>
              )}
            </Link>
          );
        })}

        {section === "admin" && (
          <Link
            href="/admin/events/new"
            className="mt-3 flex items-center gap-2.5 rounded-lg border border-dashed border-line px-3 py-2.5 text-sm font-medium text-silver transition-colors hover:border-gold/60 hover:bg-gold/10 hover:text-gold-text"
          >
            <PlusCircle size={16} />
            Event baru
          </Link>
        )}

        <div className="mt-4 space-y-1 border-t border-line pt-4">
          {session?.role === "super_admin" && (
            <Link
              href={section === "superadmin" ? "/admin" : "/superadmin"}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-silver transition-colors hover:bg-panel-raised hover:text-paper"
            >
              <ShieldCheck size={16} className="text-silver-dim" />
              {section === "superadmin" ? "Buka Admin Console" : "Buka Super Admin"}
            </Link>
          )}
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-silver transition-colors hover:bg-panel-raised hover:text-paper"
          >
            <Globe size={16} className="text-silver-dim" />
            Lihat situs publik
          </Link>
        </div>
      </nav>

      <div className="border-t border-line px-5 py-4">
        <p className="truncate text-sm font-medium text-paper">{session?.name ?? "—"}</p>
        <p className="mt-0.5 truncate text-xs text-silver-dim">{session?.email ?? ""}</p>
        <button
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-ink py-2 text-xs font-medium text-silver transition-colors hover:border-red/50 hover:bg-red/10 hover:text-red"
        >
          <LogOut size={13} /> Keluar
        </button>
      </div>
    </aside>
  );
}
