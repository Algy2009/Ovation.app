import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db/client";
import { subscriptionPlans, userSubscriptions, users, notifications } from "@/db/schema";

export const DEFAULT_PLANS = [
  {
    id: "plan_vip_monthly",
    name: "VIP Pass Bulanan",
    durationDays: 30,
    price: 49000,
    benefits: [
      "Early Access Pre-Sale 24 jam lebih awal",
      "Gratis Biaya Admin & Layanan (Rp0)",
      "Kuota pembelian hingga 4 tiket per transaksi",
      "Jalur masuk VIP Fast-Track di E-Tiket",
    ],
    isActive: true,
  },
  {
    id: "plan_vip_yearly",
    name: "VIP Pass Tahunan",
    durationDays: 365,
    price: 399000,
    benefits: [
      "Early Access Pre-Sale 24 jam lebih awal",
      "Gratis Biaya Admin & Layanan (Rp0) sepanjang tahun",
      "Kuota pembelian hingga 4 tiket per transaksi",
      "Jalur masuk VIP Fast-Track di E-Tiket",
      "Hemat 32% dibanding paket bulanan",
    ],
    isActive: true,
  },
];

export function parseBenefits(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function ensureDefaultPlans() {
  const existing = await db.select().from(subscriptionPlans);
  if (existing.length > 0) return existing;

  for (const p of DEFAULT_PLANS) {
    await db.insert(subscriptionPlans).values({
      id: p.id,
      name: p.name,
      durationDays: p.durationDays,
      price: p.price,
      benefits: JSON.stringify(p.benefits),
      isActive: p.isActive,
    });
  }
  return db.select().from(subscriptionPlans);
}

export async function expireStaleSubscriptions() {
  const now = new Date().toISOString();
  await db
    .update(userSubscriptions)
    .set({ status: "expired" })
    .where(and(eq(userSubscriptions.status, "active"), lt(userSubscriptions.expiredAt, now)));
}

export async function getActiveSubscription(userId) {
  if (!userId) return null;
  await expireStaleSubscriptions();
  const now = new Date().toISOString();

  const rows = await db
    .select()
    .from(userSubscriptions)
    .where(
      and(
        eq(userSubscriptions.userId, userId),
        eq(userSubscriptions.status, "active"),
        gt(userSubscriptions.expiredAt, now)
      )
    );

  if (rows.length === 0) return null;
  const active = rows.sort((a, b) => (a.expiredAt < b.expiredAt ? 1 : -1))[0];
  const [plan] = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.id, active.planId))
    .limit(1);

  return {
    ...active,
    plan: plan ? { ...plan, benefits: parseBenefits(plan.benefits) } : null,
  };
}

/**
 * Returns true if the event has presaleStartAt and we are currently inside
 * the 24-hour VIP-only Early Access window before general sale opens.
 */
export function isEventInPresaleOnly(event, now = new Date()) {
  if (!event?.presaleStartAt) return false;
  const start = new Date(event.presaleStartAt).getTime();
  if (Number.isNaN(start)) return false;
  const current = now.getTime();
  const end = start + 24 * 60 * 60 * 1000;
  return current >= start && current < end;
}

export async function activateSubscriptionByOrderId(orderId, extra = {}) {
  const [sub] = await db
    .select()
    .from(userSubscriptions)
    .where(eq(userSubscriptions.orderId, orderId))
    .limit(1);

  if (!sub) return { changed: false, subscription: null };
  if (sub.status === "active") return { changed: false, subscription: sub };

  const [plan] = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.id, sub.planId))
    .limit(1);

  const durationDays = plan?.durationDays || 30;
  const currentActive = await getActiveSubscription(sub.userId);
  const nowMs = Date.now();
  const baseMs =
    currentActive?.expiredAt && new Date(currentActive.expiredAt).getTime() > nowMs
      ? new Date(currentActive.expiredAt).getTime()
      : nowMs;

  const startedAt = new Date(nowMs).toISOString();
  const expiredAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();

  const updated = await db
    .update(userSubscriptions)
    .set({
      status: "active",
      startedAt,
      expiredAt,
      ...extra,
    })
    .where(and(eq(userSubscriptions.orderId, orderId), eq(userSubscriptions.status, "pending")))
    .returning({ id: userSubscriptions.id });

  if (updated.length === 0) return { changed: false, subscription: sub };

  const [user] = await db.select().from(users).where(eq(users.id, sub.userId)).limit(1);
  if (user?.email) {
    await db.insert(notifications).values({
      id: `ntf_${Math.random().toString(36).slice(2, 9)}`,
      toEmail: user.email,
      message: `${plan?.name ?? "VIP Pass"} kamu sudah aktif hingga ${expiredAt.slice(0, 10)}. Nikmati gratis biaya admin & akses Early Access!`,
      read: false,
      createdAt: startedAt,
    });
  }

  return { changed: true, subscription: { ...sub, status: "active", startedAt, expiredAt } };
}

export async function failSubscriptionByOrderId(orderId, nextStatus = "failed", extra = {}) {
  const [sub] = await db
    .select()
    .from(userSubscriptions)
    .where(eq(userSubscriptions.orderId, orderId))
    .limit(1);

  if (!sub || sub.status !== "pending") return { changed: false };
  await db
    .update(userSubscriptions)
    .set({ status: nextStatus, ...extra })
    .where(and(eq(userSubscriptions.orderId, orderId), eq(userSubscriptions.status, "pending")));
  return { changed: true };
}

export async function applyMidtransSubscriptionStatus(p) {
  const [sub] = await db
    .select()
    .from(userSubscriptions)
    .where(eq(userSubscriptions.orderId, p.order_id))
    .limit(1);

  if (!sub) return { ok: false, reason: "subscription-not-found" };
  if (Math.round(parseFloat(p.gross_amount)) !== sub.pricePaid) {
    return { ok: false, reason: "amount-mismatch" };
  }

  const extra = p.payment_type ? { paymentMethod: p.payment_type } : {};
  const s = p.transaction_status;
  if (s === "settlement" || (s === "capture" && p.fraud_status === "accept")) {
    await activateSubscriptionByOrderId(sub.orderId, extra);
  } else if (s === "expire") {
    await failSubscriptionByOrderId(sub.orderId, "expired", extra);
  } else if (s === "cancel" || s === "deny" || s === "failure") {
    await failSubscriptionByOrderId(sub.orderId, "failed", extra);
  } else if (extra.paymentMethod) {
    await db.update(userSubscriptions).set(extra).where(eq(userSubscriptions.id, sub.id));
  }
  return { ok: true };
}
