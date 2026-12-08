"use client";

import { useMemo } from "react";
import { buildSeatRows } from "@/lib/seats";

export default function SeatPicker({
  quota,
  takenSeats = [],
  selectedSeats = [],
  maxSelect = 1,
  loading = false,
  onToggle,
}) {
  const rows = useMemo(() => buildSeatRows(quota), [quota]);
  const takenSet = useMemo(() => new Set(takenSeats), [takenSeats]);
  const selectedSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

  return (
    <div>
      {/* Stage indicator */}
      <div className="mb-5 flex flex-col items-center">
        <div className="w-full max-w-md rounded-lg border border-line bg-panel-raised py-2 text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-silver-dim">
          Panggung / Stage
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-silver-dim">Memuat denah bangku venue…</div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="mx-auto flex w-fit flex-col gap-2">
            {rows.map(({ row, seats }) => {
              const left = seats.slice(0, 5);
              const right = seats.slice(5);
              return (
                <div key={row} className="flex items-center gap-2">
                  <span className="w-5 text-center text-xs font-semibold text-silver-dim">
                    {row}
                  </span>

                  <div className="flex gap-1.5">
                    {left.map((code) => (
                      <SeatButton
                        key={code}
                        code={code}
                        taken={takenSet.has(code)}
                        selected={selectedSet.has(code)}
                        disabled={!selectedSet.has(code) && selectedSeats.length >= maxSelect}
                        onToggle={onToggle}
                      />
                    ))}
                  </div>

                  {/* Center venue aisle */}
                  <div className="w-5 shrink-0" aria-hidden />

                  <div className="flex gap-1.5">
                    {right.map((code) => (
                      <SeatButton
                        key={code}
                        code={code}
                        taken={takenSet.has(code)}
                        selected={selectedSet.has(code)}
                        disabled={!selectedSet.has(code) && selectedSeats.length >= maxSelect}
                        onToggle={onToggle}
                      />
                    ))}
                  </div>

                  <span className="w-5 text-center text-xs font-semibold text-silver-dim">
                    {row}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-5 border-t border-line pt-4 text-xs text-silver-dim">
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded border border-line bg-ink" />
          Tersedia
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded border border-gold bg-gold" />
          Dipilih
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded border border-line bg-panel-raised opacity-45" />
          Terisi
        </span>
      </div>
    </div>
  );
}

function SeatButton({ code, taken, selected, disabled, onToggle }) {
  return (
    <button
      type="button"
      disabled={taken || disabled}
      onClick={() => onToggle(code)}
      aria-label={`Bangku ${code}${taken ? " sudah terisi" : selected ? " dipilih" : ""}`}
      aria-pressed={selected}
      className={`tabular-nums flex h-8 w-8 items-center justify-center rounded-md border text-[11px] font-medium transition-colors ${
        taken
          ? "cursor-not-allowed border-line bg-panel-raised text-silver-dim opacity-35"
          : selected
            ? "border-gold bg-gold font-semibold text-on-gold"
            : disabled
              ? "cursor-not-allowed border-line bg-ink text-silver-dim opacity-50"
              : "border-line bg-ink text-paper hover:border-gold hover:bg-gold/10"
      }`}
    >
      {code}
    </button>
  );
}
