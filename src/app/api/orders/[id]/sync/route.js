import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders } from "@/db/schema";
import { requireRole } from "../../../_helpers";
import { applyMidtransStatus, authHeader, expireStaleOrders, paymentMode, statusUrl } from "@/lib/payments";

// Asks Midtrans directly for the order's status. Useful on localhost, where
// Midtrans' webhook cannot reach us, and as a safety net if a webhook is missed.
export async function POST(_req, { params }) {
  const { session, error } = await requireRole("customer");
  if (error) return error;
  await expireStaleOrders();

  const { id } = await params;
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order || order.buyerEmail !== session.user.email) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (paymentMode() !== "midtrans" || order.status !== "pending") {
    return NextResponse.json({ ok: true });
  }

  try {
    const res = await fetch(statusUrl(order.id), {
      headers: { Accept: "application/json", Authorization: authHeader() },
    });
    const data = await res.json().catch(() => ({}));
    // 404 simply means the customer hasn't picked a payment method yet.
    if (res.ok && data.transaction_status) await applyMidtransStatus(data);
  } catch {
    return NextResponse.json({ error: "Tidak bisa menghubungi Midtrans." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
