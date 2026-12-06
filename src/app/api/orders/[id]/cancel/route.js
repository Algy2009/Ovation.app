import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders } from "@/db/schema";
import { requireRole } from "../../../_helpers";
import { settleOrder } from "@/lib/payments";

export async function POST(_req, { params }) {
  const { session, error } = await requireRole("customer");
  if (error) return error;

  const { id } = await params;
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order || order.buyerEmail !== session.user.email) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (order.status !== "pending") {
    return NextResponse.json({ error: "Hanya pesanan yang menunggu pembayaran yang bisa dibatalkan." }, { status: 400 });
  }
  await settleOrder(id, "cancelled");
  return NextResponse.json({ ok: true });
}
