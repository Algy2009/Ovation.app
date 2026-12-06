import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, events, ticketCategories } from "@/db/schema";
import { makeId, requireRole, requireSession } from "../_helpers";
import { expireStaleOrders, releaseStock, reserveStock, PAYMENT_WINDOW_MIN } from "@/lib/payments";

export async function GET(req) {
  const { session, error } = await requireSession();
  if (error) return error;
  await expireStaleOrders();

  const mine = new URL(req.url).searchParams.get("mine");
  if (mine) {
    const rows = await db.select().from(orders).where(eq(orders.buyerEmail, session.user.email));
    return NextResponse.json(rows);
  }

  if (!["admin", "super_admin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 403 });
  }
  const rows = await db.select().from(orders);
  return NextResponse.json(rows);
}

export async function POST(req) {
  const { session, error } = await requireRole("customer");
  if (error) return error;

  await expireStaleOrders();
  const body = await req.json().catch(() => ({}));
  const { eventId, categoryId } = body;
  const qty = Number(body.qty);

  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  const [category] = await db.select().from(ticketCategories).where(eq(ticketCategories.id, categoryId)).limit(1);
  if (!event || !category || category.eventId !== event.id || event.status !== "published") {
    return NextResponse.json({ error: "Event atau kategori tidak ditemukan." }, { status: 404 });
  }
  if (!Number.isInteger(qty) || qty < 1 || qty > event.purchaseLimit) {
    return NextResponse.json({ error: `Jumlah tiket melebihi batas ${event.purchaseLimit} per transaksi.` }, { status: 400 });
  }
  // One atomic UPDATE — safe even if many buyers hit the last tickets at once.
  if (!(await reserveStock(categoryId, qty))) {
    return NextResponse.json({ error: "Stok tiket tidak mencukupi." }, { status: 400 });
  }

  const id = makeId("ord");
  const total = category.price * qty;
  const flagged = qty >= 4;

  try {
    await db.insert(orders).values({
    id,
    eventId,
    categoryId,
    qty,
    total,
    buyerName: session.user.name,
    buyerEmail: session.user.email,
    status: "pending",
    createdAt: new Date().toISOString(),
    paymentExpiresAt: new Date(Date.now() + PAYMENT_WINDOW_MIN * 60 * 1000).toISOString(),
    flagged,
    flagReason: flagged
      ? `${qty} tiket dibeli sekaligus dalam satu transaksi — melebihi pola pembelian wajar.`
      : null,
    });
  } catch (err) {
    await releaseStock(categoryId, qty); // don't leak reserved tickets if the insert fails
    throw err;
  }

  return NextResponse.json({ id }, { status: 201 });
}
