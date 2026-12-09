"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { signIn, getSession } from "next-auth/react";
import Mark from "@/components/Mark";
import ThemeToggle from "@/components/ThemeToggle";
import { Eye, EyeOff } from "lucide-react";

function roleHome(role) {
  if (role === "admin") return "/admin";
  if (role === "super_admin") return "/superadmin";
  return "/";
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }
    setSubmitting(true);
    const result = await signIn("credentials", { email: email.trim(), password, redirect: false });
    setSubmitting(false);

    if (result?.error) {
      setError("Email atau kata sandi salah.");
      return;
    }

    const session = await getSession();
    const next = params.get("next");
    router.push(next || roleHome(session?.user?.role));
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-ink px-4 py-12">
      <div className="absolute right-6 top-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2.5">
          <Mark className="h-7 w-10 text-gold" />
          <span className="font-display text-2xl tracking-tight text-paper">OVATION</span>
        </div>
        <p className="mt-2 text-center text-sm text-silver-dim">Masuk untuk melanjutkan.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4 rounded-xl border border-line bg-panel p-6">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-paper">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="kamu@email.com"
              className="w-full rounded-lg border border-line bg-ink px-3.5 py-2.5 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-paper">Kata sandi</span>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-line bg-ink py-2.5 pl-3.5 pr-10 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-silver-dim transition-colors hover:text-paper"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && (
            <p className="rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-sm text-red">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? "Memeriksa…" : "Masuk"}
          </button>
        </form>

        <div className="mt-4 rounded-xl border border-dashed border-line bg-panel p-4 text-xs text-silver-dim">
          <p className="mb-1.5 font-semibold text-paper">Akun demo</p>
          <p>Admin: admin@ovation.id / admin123</p>
          <p>Super Admin: superadmin@ovation.id / super123</p>
          <p>Customer: dinda@example.com / customer123</p>
        </div>

        <p className="mt-5 text-center text-sm text-silver-dim">
          Belum punya akun?{" "}
          <Link href="/register" className="font-medium text-gold-text hover:opacity-80">
            Daftar sebagai customer
          </Link>
        </p>
        <p className="mt-1.5 text-center text-xs text-silver-dim">
          Penyelenggara konser?{" "}
          <Link href="/register-eo" className="font-medium text-gold-text hover:opacity-80">
            Daftar sebagai Event Organizer
          </Link>
        </p>
        <Link href="/" className="mt-2 block text-center text-sm text-silver-dim hover:text-paper">
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
