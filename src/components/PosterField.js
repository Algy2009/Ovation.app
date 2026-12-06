"use client";

import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";

export default function PosterField({ value, onChange, inputClass }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Upload gagal.");
      onChange(data.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="mb-2 block text-sm text-silver">Poster (opsional)</span>
      <div className="flex items-start gap-3">
        <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-line bg-panel-raised">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="Poster" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={20} className="text-silver-dim" />
          )}
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="rounded-md border border-line px-3 py-2 text-sm text-silver hover:border-gold hover:text-gold disabled:opacity-60"
            >
              {busy ? "Mengunggah…" : "Unggah gambar"}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="flex items-center gap-1 text-xs text-silver-dim hover:text-red"
              >
                <X size={12} /> Hapus
              </button>
            )}
          </div>
          <input
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder="…atau tempel URL gambar"
            className={inputClass}
          />
          <p className="text-xs text-silver-dim">PNG, JPG, WEBP, atau GIF — maks. 3 MB. Kosongkan untuk poster otomatis.</p>
          {error && <p className="text-xs text-red">{error}</p>}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={handleFile} />
    </div>
  );
}
