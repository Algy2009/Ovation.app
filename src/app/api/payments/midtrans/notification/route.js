import { NextResponse } from "next/server";
import { applyMidtransStatus, paymentMode, verifySignature } from "@/lib/payments";

// Webhook that Midtrans calls whenever a payment changes status.
// Configure its URL in the Midtrans dashboard (Settings > Payment > Notification URL).
export async function POST(req) {
  if (paymentMode() !== "midtrans") return NextResponse.json({ ok: true });

  const body = await req.json().catch(() => null);
  if (!verifySignature(body)) {
    return NextResponse.json({ error: "Signature tidak valid." }, { status: 403 });
  }
  await applyMidtransStatus(body);
  return NextResponse.json({ ok: true });
}
