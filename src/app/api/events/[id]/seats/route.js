import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { orders } from "@/db/schema";
import { expireStaleOrders } from "@/lib/payments";
import { parseSeats } from "@/lib/seats";

const ACTIVE_SEAT_STATUSES = ["pending", "paid", "refund_requested"];

// Returns taken seat codes for a specific event & category.
export async function GET(req, { params }) {
  await expireStaleOrders();
  const { id: eventId } = await params;
  const categoryId = new URL(req.url).searchParams.get("categoryId");

  if (!eventId || !categoryId) {
    return NextResponse.json({ takenSeats: [] });
  }

  const rows = await db
    .select({ seats: orders.seats })
    .from(orders)
    .where(
      and(
        eq(orders.eventId, eventId),
        eq(orders.categoryId, categoryId),
        inArray(orders.status, ACTIVE_SEAT_STATUSES)
      )
    );

  const taken = new Set();
  for (const row of rows) {
    for (const s of parseSeats(row.seats)) {
      taken.add(s);
    }
  }

  return NextResponse.json({ takenSeats: Array.from(taken) });
}
