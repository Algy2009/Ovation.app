// Shared admin / platform fee calculation (used by both client UI and server API).
export const ADMIN_FEE_RATE = 0.05; // 5%
export const ADMIN_FEE_MIN = 5000; // Rp 5.000 minimum per transaksi

export function calculateAdminFee(subtotal) {
  if (!subtotal || subtotal <= 0) return 0;
  return Math.max(ADMIN_FEE_MIN, Math.round(subtotal * ADMIN_FEE_RATE));
}
