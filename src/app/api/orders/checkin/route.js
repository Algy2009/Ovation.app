import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, events, ticketCategories, notifications } from "@/db/schema";
import { makeId, requireRole } from "../../_helpers";
import { parseSeats } from "@/lib/seats";

function parseScannedCode(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed?.orderId) return String(parsed.orderId).trim();
      if (parsed?.code) return String(parsed.code).trim();
    } catch {
      // treat as raw string
    }
  }
  return trimmed;
}

export async function GET() {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const [checkedRows, eventRows, catRows] = await Promise.all([
    db.select().from(orders).where(eq(orders.status, "checked_in")),
    db.select().from(events),
    db.select().from(ticketCategories),
  ]);

  const eventMap = new Map(eventRows.map((e) => [e.id, e]));
  const catMap = new Map(catRows.map((c) => [c.id, c]));

  const items = checkedRows
    .map((o) => ({
      id: o.id,
      ticketCode: `OVT-${o.id.replace(/^ord_/i, "").toUpperCase()}`,
      buyerName: o.buyerName,
      buyerEmail: o.buyerEmail,
      qty: o.qty,
      seats: parseSeats(o.seats),
      isVipMember: Boolean(o.isVipMember),
      checkedInAt: o.checkedInAt,
      eventName: eventMap.get(o.eventId)?.name ?? "—",
      categoryName: catMap.get(o.categoryId)?.name ?? "—",
    }))
    .sort((a, b) => ((a.checkedInAt || "") < (b.checkedInAt || "") ? 1 : -1))
    .slice(0, 30);

  return NextResponse.json({ items });
}

export async function POST(req) {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const input = parseScannedCode(body.code);
  if (!input) {
    return NextResponse.json({ error: "Kode tiket atau Order ID wajib diisi." }, { status: 400 });
  }

  // Support both ord_xxx and OVT-XXX formats
  const normalized = input.toUpperCase();
  const suffix = normalized.startsWith("OVT-") ? normalized.slice(4).toLowerCase() : null;

  const allOrders = await db.select().from(orders);
  const order = allOrders.find(
    (o) =>
      o.id.toLowerCase() === input.toLowerCase() ||
      (suffix && o.id.replace(/^ord_/i, "").toLowerCase() === suffix)
  );

  if (!order) {
    return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }

  if (order.status === "checked_in") {
    return NextResponse.json(
      {
        error: `Tiket sudah pernah check-in pada ${order.checkedInAt ? new Date(order.checkedInAt).toLocaleString("id-ID") : "sebelumnya"}.`,
        checkedInAt: order.checkedInAt,
      },
      { status: 409 }
    );
  }

  if (order.status !== "paid") {
    return NextResponse.json(
      { error: `Tiket tidak valid untuk check-in (status saat ini: ${order.status}).` },
      { status: 400 }
    );
  }

  const checkedInAt = new Date().toISOString();
  await db
    .update(orders)
    .set({ status: "checked_in", checkedInAt })
    .where(eq(orders.id, order.id));

  const [event] = await db.select().from(events).where(eq(events.id, order.eventId)).limit(1);
  const [category] = await db
    .select()
    .from(ticketCategories)
    .where(eq(ticketCategories.id, order.categoryId))
    .limit(1);

  await db.insert(notifications).values({
    id: makeId("ntf"),
    toEmail: order.buyerEmail,
    message: `E-tiket kamu untuk "${event?.name ?? "konser"}" berhasil check-in. Selamat menikmati acara!`,
    read: false,
    createdAt: checkedInAt,
  });

  return NextResponse.json({
    ok: true,
    checkedInAt,
    order: {
      ...order,
      status: "checked_in",
      checkedInAt,
      ticketCode: `OVT-${order.id.replace(/^ord_/i, "").toUpperCase()}`,
    },
    event: event ?? null,
    category: category ?? null,
    seats: parseSeats(order.seats),
  });
}
