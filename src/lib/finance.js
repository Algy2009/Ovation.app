// Single Source of Truth for all financial calculations & cache revalidation across Ovation.
import { revalidatePath } from "next/cache";

export const PLATFORM_CUT_RATE = 0.05; // 5% auto-cut from ticket subtotal

// Only settled/checked-in non-refunded orders count toward revenue, analytics, and withdrawable balance.
export const SETTLED_ORDER_STATUSES = new Set(["paid", "checked_in"]);

/**
 * Consistent financial breakdown for a single order.
 */
export function computeOrderBreakdown(order) {
  const adminFee = Number(order.adminFee ?? 0);
  const totalBayar = Number(order.total ?? 0);
  const subtotalTiket = Math.max(0, totalBayar - adminFee);
  const potonganPlatform = Math.round(subtotalTiket * PLATFORM_CUT_RATE);
  const pendapatanPlatform = potonganPlatform + adminFee;
  const pendapatanBersihEo = subtotalTiket - potonganPlatform;

  return {
    adminFee,
    subtotalTiket,
    totalBayar,
    potonganPlatform,
    pendapatanPlatform,
    pendapatanBersihEo,
  };
}

/**
 * Shared financial snapshot used identically by:
 * - /api/orders/history (Admin & Super Admin)
 * - /api/admin/reconciliation (Admin / EO)
 * - /api/superadmin/withdrawals (Super Admin)
 */
export function computeFinancialSnapshot({ orders = [], subscriptions = [], withdrawals = [] }) {
  let paidOrders = 0;
  let paidTickets = 0;
  let totalRevenue = 0;
  let totalSubtotalTiket = 0;
  let totalAdminFees = 0;
  let totalPlatformCut = 0;
  let ticketAutoCutFee = 0;
  let eoNetRevenue = 0;

  for (const o of orders) {
    if (!SETTLED_ORDER_STATUSES.has(o.status)) continue;
    const b = computeOrderBreakdown(o);
    paidOrders += 1;
    paidTickets += Number(o.qty ?? 0);
    totalRevenue += b.totalBayar;
    totalSubtotalTiket += b.subtotalTiket;
    totalAdminFees += b.adminFee;
    totalPlatformCut += b.potonganPlatform;
    ticketAutoCutFee += b.pendapatanPlatform;
    eoNetRevenue += b.pendapatanBersihEo;
  }

  let membershipRevenue = 0;
  for (const s of subscriptions) {
    if (s.status === "active" || s.status === "expired") {
      membershipRevenue += Number(s.pricePaid ?? 0);
    }
  }

  let totalWithdrawn = 0;
  let withdrawnAutoCut = 0;
  let withdrawnMembership = 0;
  let withdrawnAll = 0;

  // Count both completed and pending withdrawals so pending requests hold balance and prevent double withdrawal.
  for (const w of withdrawals) {
    if (w.status !== "completed" && w.status !== "pending") continue;
    const amt = Number(w.amount ?? 0);
    totalWithdrawn += amt;
    if (w.source === "auto_cut") withdrawnAutoCut += amt;
    else if (w.source === "membership") withdrawnMembership += amt;
    else withdrawnAll += amt;
  }

  const grossPlatformBalance = ticketAutoCutFee + membershipRevenue;
  const availableBalance = Math.max(0, grossPlatformBalance - totalWithdrawn);
  const availableAutoCut = Math.max(0, Math.min(availableBalance, ticketAutoCutFee - withdrawnAutoCut));
  const availableMembership = Math.max(0, Math.min(availableBalance, membershipRevenue - withdrawnMembership));

  return {
    paidOrders,
    paidTickets,
    totalRevenue,
    totalSubtotalTiket,
    totalAdminFees,
    totalPlatformCut,
    ticketAutoCutFee,
    eoNetRevenue,
    membershipRevenue,
    grossPlatformBalance,
    totalWithdrawn,
    withdrawnAutoCut,
    withdrawnMembership,
    withdrawnAll,
    availableBalance,
    availableAutoCut,
    availableMembership,
  };
}

/**
 * Revalidate all relevant Next.js routes after financial, order, refund, withdrawal, or event approval mutations.
 */
export function revalidateAllFinancialAndEventPaths(eventId = null) {
  const paths = [
    "/",
    "/account",
    "/admin",
    "/admin/events",
    "/admin/orders",
    "/admin/reconciliation",
    "/admin/analytics",
    "/superadmin",
    "/superadmin/events",
    "/superadmin/orders",
    "/superadmin/withdrawals",
    "/superadmin/subscriptions",
    "/superadmin/refunds",
  ];
  if (eventId) {
    paths.push(`/events/${eventId}`, `/admin/events/${eventId}`);
  }
  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch {
      // ignore outside Next request lifecycle
    }
  }
}
