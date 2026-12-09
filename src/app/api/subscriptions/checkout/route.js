import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { subscriptionPlans, userSubscriptions } from "@/db/schema";
import { makeId, requireRole } from "../../_helpers";
import { ensureDefaultPlans } from "@/lib/subscriptions";
import { authHeader, paymentMode, snapUrl } from "@/lib/payments";

export async function POST(req) {
  const { session, error } = await requireRole("customer");
  if (error) return error;

  await ensureDefaultPlans();
  const body = await req.json().catch(() => ({}));
  const planId = String(body.planId || "");

  const [plan] = await db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.id, planId))
    .limit(1);

  if (!plan || !plan.isActive) {
    return NextResponse.json({ error: "Paket langganan tidak ditemukan." }, { status: 404 });
  }

  const id = makeId("sub");
  const orderId = `SUB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  await db.insert(userSubscriptions).values({
    id,
    userId: session.user.id,
    planId: plan.id,
    orderId,
    pricePaid: plan.price,
    status: "pending",
    createdAt: new Date().toISOString(),
  });

  const mode = paymentMode();
  if (mode === "mock") {
    return NextResponse.json({ mode: "mock", orderId, plan }, { status: 201 });
  }

  const origin = process.env.AUTH_URL || new URL(req.url).origin;
  const payload = {
    transaction_details: { order_id: orderId, gross_amount: plan.price },
    item_details: [
      {
        id: plan.id,
        price: plan.price,
        quantity: 1,
        name: plan.name.slice(0, 50),
      },
    ],
    customer_details: { first_name: session.user.name, email: session.user.email },
    callbacks: { finish: `${origin}/vip-pass?sub=${encodeURIComponent(orderId)}` },
  };

  let res;
  try {
    res = await fetch(snapUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return NextResponse.json({ error: "Tidak bisa menghubungi Midtrans. Coba lagi." }, { status: 502 });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.redirect_url) {
    return NextResponse.json(
      { error: data?.error_messages?.[0] || "Midtrans menolak permintaan pembayaran langganan." },
      { status: 502 }
    );
  }

  await db
    .update(userSubscriptions)
    .set({ paymentRef: data.token })
    .where(eq(userSubscriptions.orderId, orderId));

  return NextResponse.json(
    { mode: "midtrans", orderId, redirectUrl: data.redirect_url, token: data.token },
    { status: 201 }
  );
}
