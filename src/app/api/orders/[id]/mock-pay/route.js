import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders } from "@/db/schema";
import { requireRole } from "../../../_helpers";
import { expireStaleOrders, paymentMode, settleOrder } from "@/lib/payments";

// Simulation only: refuses to run once a real Midtrans key is configured.
export async function POST(req, { params }) {
  if (paymentMode() !== "mock") {
    return NextResponse.json({ error: "Simulasi pembayaran dinonaktifkan." }, { status: 403 });
  }
  const { session, error } = await requireRole("customer");
  if (error) return error;
  await expireStaleOrders();

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order || order.buyerEmail !== session.user.email) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (order.status !== "pending") {
    return NextResponse.json({ error: "Pesanan ini tidak menunggu pembayaran." }, { status: 400 });
  }

  const method = String(body?.method || "simulasi");
  if (body?.result === "failed") await settleOrder(id, "failed", { paymentMethod: method });
  else await settleOrder(id, "paid", { paymentMethod: method });
  return NextResponse.json({ ok: true });
}
