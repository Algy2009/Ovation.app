// Server-side payment helpers (Midtrans + mock fallback).
// Written with plain `await` + `.returning()` so it runs on both SQLite and PostgreSQL.
import crypto from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, ticketCategories, notifications, events } from "@/db/schema";

export const PAYMENT_WINDOW_MIN = 15;

export function paymentMode() {
  return process.env.MIDTRANS_SERVER_KEY ? "midtrans" : "mock";
}
const isProd = () => process.env.MIDTRANS_IS_PRODUCTION === "true";
export const snapUrl = () =>
  isProd()
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";
export const statusUrl = (orderId) =>
  `${isProd() ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com"}/v2/${orderId}/status`;
export const authHeader = () =>
  "Basic " + Buffer.from(`${process.env.MIDTRANS_SERVER_KEY}:`).toString("base64");

function makeId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

async function notify(email, message) {
  await db.insert(notifications).values({
    id: makeId("ntf"),
    toEmail: email,
    message,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Atomically take `qty` tickets from a category. Returns false (and changes
 * nothing) if there isn't enough stock. A single conditional UPDATE means two
 * buyers can never both grab the last ticket, even with many server processes.
 */
export async function reserveStock(categoryId, qty) {
  const rows = await db
    .update(ticketCategories)
    .set({ sold: sql`${ticketCategories.sold} + ${qty}` })
    .where(and(eq(ticketCategories.id, categoryId), sql`${ticketCategories.sold} + ${qty} <= ${ticketCategories.quota}`))
    .returning({ id: ticketCategories.id });
  return rows.length > 0;
}

export async function releaseStock(categoryId, qty) {
  await db
    .update(ticketCategories)
    .set({
      sold: sql`CASE WHEN ${ticketCategories.sold} - ${qty} < 0 THEN 0 ELSE ${ticketCategories.sold} - ${qty} END`,
    })
    .where(eq(ticketCategories.id, categoryId));
}

/**
 * Move a PENDING order to a final state. Idempotent: does nothing if the
 * order already left "pending" (so repeated webhooks are harmless).
 */
export async function settleOrder(orderId, next, extra = {}) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return { changed: false, order: null };

  // Payment arrived after we already expired/cancelled the order.
  if (next === "paid" && ["expired", "cancelled", "failed"].includes(order.status)) {
    if (await reserveStock(order.categoryId, order.qty)) {
      await db.update(orders).set({ status: "paid", ...extra }).where(eq(orders.id, orderId));
      await notify(order.buyerEmail, "Pembayaran kamu diterima. E-tiket sudah tersedia.");
      return { changed: true, order: { ...order, status: "paid" } };
    }
    await db
      .update(orders)
      .set({
        flagged: true,
        flagReason: "Pembayaran masuk setelah pesanan kedaluwarsa dan stok sudah habis — perlu refund manual.",
        ...extra,
      })
      .where(eq(orders.id, orderId));
    return { changed: false, order };
  }

  if (order.status !== "pending") return { changed: false, order };

  // The status guard in WHERE makes this a compare-and-set: only one caller wins.
  const won = await db
    .update(orders)
    .set({ status: next, ...extra })
    .where(and(eq(orders.id, orderId), eq(orders.status, "pending")))
    .returning({ id: orders.id });
  if (won.length === 0) return { changed: false, order };

  if (next === "paid") {
    const [event] = await db.select().from(events).where(eq(events.id, order.eventId)).limit(1);
    await notify(order.buyerEmail, `Pembayaran untuk "${event?.name ?? "event"}" berhasil. E-tiket kamu sudah tersedia.`);
  } else {
    await releaseStock(order.categoryId, order.qty);
    const label = { expired: "kedaluwarsa", cancelled: "dibatalkan", failed: "gagal" }[next] ?? next;
    await notify(order.buyerEmail, `Pesanan ${order.id} ${label}. Tiket dikembalikan ke stok.`);
  }
  return { changed: true, order: { ...order, status: next } };
}

/** Expire every pending order whose payment window has passed. */
export async function expireStaleOrders() {
  const now = new Date().toISOString();
  const stale = await db
    .select()
    .from(orders)
    .where(and(eq(orders.status, "pending"), lt(orders.paymentExpiresAt, now)));
  for (const o of stale) await settleOrder(o.id, "expired");
}

export function verifySignature(p) {
  if (!p?.signature_key || !process.env.MIDTRANS_SERVER_KEY) return false;
  const expected = crypto
    .createHash("sha512")
    .update(`${p.order_id}${p.status_code}${p.gross_amount}${process.env.MIDTRANS_SERVER_KEY}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(String(p.signature_key));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Apply a Midtrans transaction payload (webhook body or status API response). */
export async function applyMidtransStatus(p) {
  const [order] = await db.select().from(orders).where(eq(orders.id, p.order_id)).limit(1);
  if (!order) return { ok: false, reason: "order-not-found" };
  if (Math.round(parseFloat(p.gross_amount)) !== order.total) return { ok: false, reason: "amount-mismatch" };

  const extra = p.payment_type ? { paymentMethod: p.payment_type } : {};
  const s = p.transaction_status;
  if (s === "settlement" || (s === "capture" && p.fraud_status === "accept")) {
    await settleOrder(order.id, "paid", extra);
  } else if (s === "expire") {
    await settleOrder(order.id, "expired", extra);
  } else if (s === "cancel") {
    await settleOrder(order.id, "cancelled", extra);
  } else if (s === "deny" || s === "failure") {
    await settleOrder(order.id, "failed", extra);
  } else if (extra.paymentMethod) {
    await db.update(orders).set(extra).where(eq(orders.id, order.id));
  }
  return { ok: true };
}
