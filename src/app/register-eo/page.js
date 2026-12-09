"use client";

import { useState } from "react";
import Link from "next/link";
import Mark from "@/components/Mark";
import ThemeToggle from "@/components/ThemeToggle";
import { CheckCircle2 } from "lucide-react";

export default function RegisterEoPage() {
  const [form, setForm] = useState({ name: "", company: "", email: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/organizers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Gagal mengirim pengajuan EO.");
      }
      setSubmitted(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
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
        <p className="mt-2 text-center text-sm text-silver-dim">
          Daftar sebagai Event Organizer (EO) resmi.
        </p>

        {submitted ? (
          <div className="mt-8 rounded-xl border border-gold/40 bg-panel p-6 text-center">
            <CheckCircle2 size={32} className="mx-auto text-gold-text" />
            <h2 className="mt-3 font-display text-lg text-paper">Pengajuan Terkirim</h2>
            <p className="mt-2 text-xs leading-relaxed text-silver">
              Tim Super Admin akan memverifikasi data Anda. Setelah disetujui, kredensial login (email & kata sandi sementara) akan dikirim otomatis ke{" "}
              <span className="font-semibold text-paper">{form.email}</span>.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block w-full rounded-lg bg-gold py-2.5 text-sm font-semibold text-on-gold hover:opacity-90"
            >
              Ke Halaman Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-4 rounded-xl border border-line bg-panel p-6">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-paper">Nama PIC / Penanggung Jawab</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nama lengkap"
                className="w-full rounded-lg border border-line bg-ink px-3.5 py-2.5 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-paper">Nama Perusahaan / EO</span>
              <input
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="PT Suara Nusantara"
                className="w-full rounded-lg border border-line bg-ink px-3.5 py-2.5 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-paper">Email Resmi EO</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="eo@perusahaan.com"
                className="w-full rounded-lg border border-line bg-ink px-3.5 py-2.5 text-sm text-paper placeholder:text-silver-dim focus:border-gold focus:outline-none"
              />
            </label>

            {error && (
              <p className="rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-sm text-red">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-on-gold transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? "Mengirim…" : "Ajukan Akun EO"}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-silver-dim">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-medium text-gold-text hover:opacity-80">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
