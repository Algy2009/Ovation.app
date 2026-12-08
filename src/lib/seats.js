// Venue seat layout generator & helpers for ticket categories.

export const SEATS_PER_ROW = 10;
export const MAX_DISPLAY_SEATS = 60; // Up to 6 rows (A-F) per venue section for clean UI

export function getRowLabel(index) {
  return String.fromCharCode(65 + index); // 0 -> A, 1 -> B, ...
}

/**
 * Generate venue seating rows for a given category quota.
 * Returns an array of rows: [{ row: "A", seats: ["A1", ..., "A10"] }, ...]
 */
export function buildSeatRows(quota) {
  const total = Math.max(SEATS_PER_ROW, Math.min(Number(quota) || 40, MAX_DISPLAY_SEATS));
  const rowCount = Math.ceil(total / SEATS_PER_ROW);
  const rows = [];
  let remaining = total;

  for (let r = 0; r < rowCount; r++) {
    const label = getRowLabel(r);
    const count = Math.min(SEATS_PER_ROW, remaining);
    const seats = [];
    for (let c = 1; c <= count; c++) {
      seats.push(`${label}${c}`);
    }
    rows.push({ row: label, seats });
    remaining -= count;
  }
  return rows;
}

/** Safely parse stored JSON seats string into string[]. */
export function parseSeats(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}
