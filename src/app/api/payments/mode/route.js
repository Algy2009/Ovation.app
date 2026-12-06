import { NextResponse } from "next/server";
import { paymentMode, PAYMENT_WINDOW_MIN } from "@/lib/payments";

export async function GET() {
  return NextResponse.json({ mode: paymentMode(), windowMinutes: PAYMENT_WINDOW_MIN });
}
