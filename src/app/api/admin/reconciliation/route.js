import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { events, ticketCategories, orders } from "@/db/schema";
import { requireRole } from "../../_helpers";
import { expireStaleOrders } from "@/lib/payments";
import { computeOrderBreakdown, SETTLED_ORDER_STATUSES } from "@/lib/finance";

export async function GET(req) {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  await expireStaleOrders();

  const url = new URL(req.url);
  const eventIdFilter = (url.searchParams.get("eventId") || "all").trim();

  const [eventRows, catRows, orderRows] = await Promise.all([
    db.select().from(events),
    db.select().from(ticketCategories),
    db.select().from(orders),
  ]);

  const eventMap = new Map(eventRows.map((e) => [e.id, e]));
  const catMap = new Map(catRows.map((c) => [c.id, c]));

  // Aggregate settled non-refunded orders by (eventId, categoryId) using Single Source of Truth
  const bucketMap = new Map();
  let totalGross = 0;
  let totalPlatformCut = 0;
  let totalAdminFee = 0;
  let totalEoNet = 0;
  let totalTickets = 0;

  for (const o of orderRows) {
    if (!SETTLED_ORDER_STATUSES.has(o.status)) continue;
    if (eventIdFilter !== "all" && o.eventId !== eventIdFilter) continue;

    const b = computeOrderBreakdown(o);
    totalGross += b.subtotalTiket;
    totalPlatformCut += b.potonganPlatform;
    totalAdminFee += b.adminFee;
    totalEoNet += b.pendapatanBersihEo;
    totalTickets += o.qty;

    const key = `${o.eventId}::${o.categoryId}`;
    const existing = bucketMap.get(key) || {
      eventId: o.eventId,
      eventName: eventMap.get(o.eventId)?.name ?? "—",
      categoryId: o.categoryId,
      categoryName: catMap.get(o.categoryId)?.name ?? "—",
      price: catMap.get(o.categoryId)?.price ?? 0,
      sold: 0,
      gross: 0,
      fee: 0,
      adminFee: 0,
      net: 0,
    };

    existing.sold += o.qty;
    existing.gross += b.subtotalTiket;
    existing.fee += b.potonganPlatform;
    existing.adminFee += b.adminFee;
    existing.net += b.pendapatanBersihEo;
    bucketMap.set(key, existing);
  }

  const rows = Array.from(bucketMap.values()).sort((a, b) => b.gross - a.gross);

  return NextResponse.json({
    rows,
    totals: {
      tickets: totalTickets,
      gross: totalGross,
      fee: totalPlatformCut,
      adminFee: totalAdminFee,
      platformTotal: totalPlatformCut + totalAdminFee,
      net: totalEoNet,
    },
    events: eventRows.map((e) => ({ id: e.id, name: e.name })),
  });
}
