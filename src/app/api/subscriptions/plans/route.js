import { NextResponse } from "next/server";
import { ensureDefaultPlans, parseBenefits } from "@/lib/subscriptions";

export async function GET() {
  const rows = await ensureDefaultPlans();
  const plans = rows
    .filter((p) => p.isActive)
    .map((p) => ({
      ...p,
      benefits: parseBenefits(p.benefits),
    }))
    .sort((a, b) => a.durationDays - b.durationDays);

  return NextResponse.json({ plans });
}
