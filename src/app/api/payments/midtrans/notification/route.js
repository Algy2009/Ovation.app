import { NextResponse } from "next/server";
import { applyMidtransStatus, paymentMode, verifySignature } from "@/lib/payments";
import { applyMidtransSubscriptionStatus } from "@/lib/subscriptions";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

// Webhook that Midtrans calls whenever a payment changes status.
// Configure its URL in the Midtrans dashboard (Settings > Payment > Notification URL).
export async function POST(req) {
  if (paymentMode() !== "midtrans") return NextResponse.json({ ok: true });

  const body = await req.json().catch(() => null);
  if (!verifySignature(body)) {
    return NextResponse.json({ error: "Signature tidak valid." }, { status: 403 });
  }

  if (String(body?.order_id || "").startsWith("SUB-")) {
    await applyMidtransSubscriptionStatus(body);
  } else {
    await applyMidtransStatus(body);
  }

  revalidateAllFinancialAndEventPaths();
  return NextResponse.json({ ok: true });
}
