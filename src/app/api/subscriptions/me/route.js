import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { userSubscriptions, subscriptionPlans } from "@/db/schema";
import { requireSession } from "../../_helpers";
import { getActiveSubscription, parseBenefits } from "@/lib/subscriptions";
import { paymentMode } from "@/lib/payments";

export async function GET() {
  const { session, error } = await requireSession();
  if (error) return error;

  const activeSubscription = await getActiveSubscription(session.user.id);
  const rows = await db
    .select()
    .from(userSubscriptions)
    .where(eq(userSubscriptions.userId, session.user.id));

  const plans = await db.select().from(subscriptionPlans);
  const planMap = new Map(plans.map((p) => [p.id, { ...p, benefits: parseBenefits(p.benefits) }]));

  const history = rows
    .map((r) => ({ ...r, plan: planMap.get(r.planId) ?? null }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return NextResponse.json({
    isVip: Boolean(activeSubscription),
    activeSubscription,
    history,
    paymentMode: paymentMode(),
  });
}
