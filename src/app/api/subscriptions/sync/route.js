import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { userSubscriptions } from "@/db/schema";
import { requireRole } from "../../_helpers";
import { authHeader, paymentMode, statusUrl } from "@/lib/payments";
import {
  activateSubscriptionByOrderId,
  applyMidtransSubscriptionStatus,
  failSubscriptionByOrderId,
  getActiveSubscription,
} from "@/lib/subscriptions";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

export async function POST(req) {
  const { session, error } = await requireRole("customer");
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const orderId = String(body.orderId || "").trim();
  if (!orderId) {
    return NextResponse.json({ error: "orderId wajib diisi." }, { status: 400 });
  }

  const [sub] = await db
    .select()
    .from(userSubscriptions)
    .where(eq(userSubscriptions.orderId, orderId))
    .limit(1);

  if (!sub || sub.userId !== session.user.id) {
    return NextResponse.json({ error: "Transaksi langganan tidak ditemukan." }, { status: 404 });
  }

  const mode = paymentMode();
  if (mode === "mock") {
    if (body.mockResult === "success") {
      await activateSubscriptionByOrderId(orderId, { paymentMethod: body.method || "Mock QRIS" });
    } else if (body.mockResult === "failed") {
      await failSubscriptionByOrderId(orderId, "failed", { paymentMethod: body.method || "Mock" });
    }
  } else if (sub.status === "pending") {
    try {
      const res = await fetch(statusUrl(orderId), {
        headers: { Accept: "application/json", Authorization: authHeader() },
      });
      if (res.ok) {
        const data = await res.json();
        await applyMidtransSubscriptionStatus(data);
      }
    } catch {
      // ignore transient network error
    }
  }

  revalidateAllFinancialAndEventPaths();
  const activeSubscription = await getActiveSubscription(session.user.id);
  return NextResponse.json({
    isVip: Boolean(activeSubscription),
    activeSubscription,
  });
}
