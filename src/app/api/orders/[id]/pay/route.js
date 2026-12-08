import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, events, ticketCategories } from "@/db/schema";
import { requireRole } from "../../../_helpers";
import { authHeader, expireStaleOrders, paymentMode, snapUrl, PAYMENT_WINDOW_MIN } from "@/lib/payments";

// Starts (or resumes) payment for a pending order.
export async function POST(req, { params }) {
  const { session, error } = await requireRole("customer");
  if (error) return error;
  await expireStaleOrders();

  const { id } = await params;
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order || order.buyerEmail !== session.user.email) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (order.status !== "pending") {
    return NextResponse.json({ error: "Pesanan ini tidak menunggu pembayaran." }, { status: 400 });
  }

  const mode = paymentMode();
  if (mode === "mock") return NextResponse.json({ mode });

  const [event] = await db.select().from(events).where(eq(events.id, order.eventId)).limit(1);
  const [category] = await db.select().from(ticketCategories).where(eq(ticketCategories.id, order.categoryId)).limit(1);
  const origin = process.env.AUTH_URL || new URL(req.url).origin;

  // Midtrans needs a unique order_id per Snap token; reuse the same order id
  // and let Midtrans return the existing token when we retry.
  const remainingMin = Math.max(
    1,
    Math.ceil((new Date(order.paymentExpiresAt).getTime() - Date.now()) / 60000)
  );
  const adminFee = order.adminFee ?? 0;
  const unitPrice = category?.price ?? Math.round((order.total - adminFee) / order.qty);
  const itemDetails = [
    {
      id: category?.id ?? order.categoryId,
      price: unitPrice,
      quantity: order.qty,
      name: `${event?.name ?? "Tiket"} - ${category?.name ?? ""}`.slice(0, 50),
    },
  ];
  if (adminFee > 0) {
    itemDetails.push({
      id: "ADMIN_FEE",
      price: adminFee,
      quantity: 1,
      name: "Biaya Admin & Layanan",
    });
  }

  const payload = {
    transaction_details: { order_id: order.id, gross_amount: order.total },
    item_details: itemDetails,
    customer_details: { first_name: order.buyerName, email: order.buyerEmail },
    expiry: { unit: "minutes", duration: Math.min(remainingMin, PAYMENT_WINDOW_MIN) },
    callbacks: { finish: `${origin}/account/tickets/${order.id}` },
  };

  let res;
  try {
    res = await fetch(snapUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: authHeader() },
      body: JSON.stringify(payload),
    });
  } catch {
    return NextResponse.json({ error: "Tidak bisa menghubungi Midtrans. Coba lagi." }, { status: 502 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.redirect_url) {
    return NextResponse.json(
      { error: data?.error_messages?.[0] || "Midtrans menolak permintaan pembayaran." },
      { status: 502 }
    );
  }

  await db.update(orders).set({ paymentRef: data.token }).where(eq(orders.id, order.id));
  return NextResponse.json({ mode, redirectUrl: data.redirect_url, token: data.token });
}
