import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { events, orders, refundRequests, notifications } from "@/db/schema";
import { makeId, requireRole } from "../../../_helpers";
import { releaseStock } from "@/lib/payments";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

export async function POST(req, { params }) {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const reason = String(body.reason || "").trim() || "Konser dibatalkan / gagal tayang oleh penyelenggara.";

  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) {
    return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });
  }
  if (event.status === "cancelled") {
    return NextResponse.json({ error: "Event ini sudah dibatalkan." }, { status: 400 });
  }

  await db
    .update(events)
    .set({ status: "cancelled", cancelReason: reason })
    .where(eq(events.id, id));

  const eventOrders = await db.select().from(orders).where(eq(orders.eventId, id));
  const now = new Date().toISOString();
  let affectedPaidOrders = 0;
  let cancelledPendingOrders = 0;

  for (const o of eventOrders) {
    if (o.status === "pending") {
      await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, o.id));
      await releaseStock(o.categoryId, o.qty);
      await db.insert(notifications).values({
        id: makeId("ntf"),
        toEmail: o.buyerEmail,
        message: `Konser "${event.name}" dibatalkan (${reason}). Pesanan ${o.id} dibatalkan otomatis.`,
        read: false,
        createdAt: now,
      });
      cancelledPendingOrders += 1;
    } else if (o.status === "paid" || o.status === "refund_requested") {
      await db.update(orders).set({ status: "refunded" }).where(eq(orders.id, o.id));
      await releaseStock(o.categoryId, o.qty);
      await db.insert(refundRequests).values({
        id: makeId("ref"),
        orderId: o.id,
        reason: `Konser gagal tayang: ${reason}`,
        refundType: "full",
        refundAmount: o.total,
        status: "approved",
        createdAt: now,
      });
      await db.insert(notifications).values({
        id: makeId("ntf"),
        toEmail: o.buyerEmail,
        message: `Konser "${event.name}" gagal tayang (${reason}). Refund penuh sebesar Rp ${o.total.toLocaleString("id-ID")} untuk pesanan ${o.id} otomatis diproses.`,
        read: false,
        createdAt: now,
      });
      affectedPaidOrders += 1;
    }
  }

  revalidateAllFinancialAndEventPaths(id);
  return NextResponse.json({
    ok: true,
    affectedPaidOrders,
    cancelledPendingOrders,
  });
}
