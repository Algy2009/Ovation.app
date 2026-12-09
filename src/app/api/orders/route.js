import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, events, ticketCategories } from "@/db/schema";
import { makeId, requireRole, requireSession } from "../_helpers";
import { expireStaleOrders, releaseStock, reserveStock, PAYMENT_WINDOW_MIN } from "@/lib/payments";
import { calculateAdminFee } from "@/lib/fees";
import { parseSeats } from "@/lib/seats";
import { getActiveSubscription, isEventInPresaleOnly } from "@/lib/subscriptions";

const ACTIVE_SEAT_STATUSES = ["pending", "paid", "refund_requested"];
const SEAT_CODE_RE = /^[A-Z]\d{1,2}$/;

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
  const requestedSeats = Array.isArray(body.seats)
    ? body.seats.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
    : [];

  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  const [category] = await db.select().from(ticketCategories).where(eq(ticketCategories.id, categoryId)).limit(1);
  if (!event || !category || category.eventId !== event.id || event.status !== "published") {
    return NextResponse.json({ error: "Event atau kategori tidak ditemukan." }, { status: 404 });
  }

  const activeSub = await getActiveSubscription(session.user.id);
  const isVip = Boolean(activeSub);

  if (isEventInPresaleOnly(event) && !isVip) {
    return NextResponse.json(
      { error: "Event ini sedang dalam masa Pre-Sale khusus member VIP Pass." },
      { status: 403 }
    );
  }

  const maxAllowed = Math.min(event.purchaseLimit || 4, isVip ? 4 : 2);
  if (!Number.isInteger(qty) || qty < 1 || qty > maxAllowed) {
    return NextResponse.json(
      {
        error: isVip
          ? `Jumlah tiket melebihi batas ${maxAllowed} per transaksi.`
          : `Akun Regular maksimal ${maxAllowed} tiket per transaksi. Upgrade ke VIP Pass untuk beli hingga 4 tiket.`,
      },
      { status: 400 }
    );
  }

  // Validate selected venue seats when provided.
  if (requestedSeats.length > 0) {
    const uniqueSeats = Array.from(new Set(requestedSeats));
    if (uniqueSeats.length !== qty || uniqueSeats.some((s) => !SEAT_CODE_RE.test(s))) {
      return NextResponse.json(
        { error: `Pilih tepat ${qty} bangku yang valid sesuai jumlah tiket.` },
        { status: 400 }
      );
    }

    const activeOrders = await db
      .select({ seats: orders.seats })
      .from(orders)
      .where(
        and(
          eq(orders.eventId, eventId),
          eq(orders.categoryId, categoryId),
          inArray(orders.status, ACTIVE_SEAT_STATUSES)
        )
      );

    const taken = new Set();
    for (const row of activeOrders) {
      for (const s of parseSeats(row.seats)) taken.add(s);
    }
    const conflict = uniqueSeats.find((s) => taken.has(s));
    if (conflict) {
      return NextResponse.json(
        { error: `Bangku ${conflict} sudah dipesan orang lain. Silakan pilih bangku lain.` },
        { status: 409 }
      );
    }
  }

  // One atomic UPDATE — safe even if many buyers hit the last tickets at once.
  if (!(await reserveStock(categoryId, qty))) {
    return NextResponse.json({ error: "Stok tiket tidak mencukupi." }, { status: 400 });
  }

  const id = makeId("ord");
  const subtotal = category.price * qty;
  const adminFee = isVip ? 0 : calculateAdminFee(subtotal);
  const total = subtotal + adminFee;
  const flagged = qty >= 4;

  try {
    await db.insert(orders).values({
      id,
      eventId,
      categoryId,
      qty,
      adminFee,
      total,
      isVipMember: isVip,
      seats: requestedSeats.length > 0 ? JSON.stringify(requestedSeats) : null,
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
