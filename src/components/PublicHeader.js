"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Ticket, LayoutGrid, Crown } from "lucide-react";
import Mark from "./Mark";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";
import { useAuth } from "@/lib/auth";

export default function PublicHeader() {
  const { session, logout } = useAuth();
  const pathname = usePathname();

  function handleLogout() {
    logout();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-panel">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Mark className="h-5 w-8 text-gold" />
          <span className="font-display text-lg tracking-tight text-paper">OVATION</span>
        </Link>

        <nav className="hidden items-center gap-1 text-sm sm:flex">
          <Link
            href="/"
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
              pathname === "/"
                ? "bg-gold/15 text-gold-text"
                : "text-silver hover:bg-panel-raised hover:text-paper"
            }`}
          >
            Cari Event
          </Link>
          <Link
            href="/vip-pass"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              pathname === "/vip-pass"
                ? "bg-gold/15 text-gold-text"
                : "text-silver hover:bg-panel-raised hover:text-paper"
            }`}
          >
            <Crown size={14} className="text-gold-text" />
            VIP Pass
          </Link>
          <Link
            href="/help"
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
              pathname === "/help"
                ? "bg-gold/15 text-gold-text"
                : "text-silver hover:bg-panel-raised hover:text-paper"
            }`}
          >
            Bantuan
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />

          {session?.role === "customer" ? (
            <>
              <NotificationBell />
              <Link
                href="/account"
                className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${
                  pathname.startsWith("/account")
                    ? "border-gold/40 bg-gold/15 text-gold-text"
                    : "border-line bg-panel text-silver hover:bg-panel-raised hover:text-paper"
                }`}
              >
                <Ticket size={15} />
                <span className="hidden sm:inline">{session.name.split(" ")[0]}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-panel text-silver-dim transition-colors hover:border-red/40 hover:bg-red/10 hover:text-red"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut size={15} />
              </button>
            </>
          ) : session?.role === "admin" || session?.role === "super_admin" ? (
            <>
              <Link
                href={session.role === "super_admin" ? "/superadmin" : "/admin"}
                className="flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-medium text-paper transition-colors hover:bg-panel-raised"
              >
                <LayoutGrid size={15} className="text-gold-text" />
                <span className="hidden sm:inline">Console</span>
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-panel text-silver-dim transition-colors hover:border-red/40 hover:bg-red/10 hover:text-red"
                aria-label="Keluar"
                title="Keluar"
              >
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-gold px-4 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90"
            >
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
