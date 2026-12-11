import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, events, ticketCategories } from "@/db/schema";
import { requireSession } from "../../_helpers";
import { expireStaleOrders } from "@/lib/payments";
import { parseSeats } from "@/lib/seats";
import { computeOrderBreakdown, computeFinancialSnapshot } from "@/lib/finance";

const TICKET_VISIBLE_STATUSES = new Set(["paid", "checked_in", "refund_requested", "refunded"]);
const CANCELLED_GROUP = new Set(["expired", "cancelled", "failed", "blocked"]);

function makeTicketCode(orderId) {
  const clean = String(orderId || "").replace(/^ord_/i, "").toUpperCase();
  return `OVT-${clean}`;
}

export async function GET(req) {
  const { session, error } = await requireSession();
  if (error) return error;

  await expireStaleOrders();

  const url = new URL(req.url);
  const role = session.user.role;
  const isStaff = role === "admin" || role === "super_admin";
  const mineOnly = !isStaff || url.searchParams.get("mine") === "1";

  const statusFilter = (url.searchParams.get("status") || "all").trim();
  const eventFilter = (url.searchParams.get("eventId") || "all").trim();
  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "10", 10) || 10));

  const [orderRows, eventRows, categoryRows] = await Promise.all([
    mineOnly
      ? db.select().from(orders).where(eq(orders.buyerEmail, session.user.email))
      : db.select().from(orders),
    db.select().from(events),
    db.select().from(ticketCategories),
  ]);

  const eventMap = new Map(eventRows.map((e) => [e.id, e]));
  const categoryMap = new Map(categoryRows.map((c) => [c.id, c]));

  const enriched = orderRows
    .map((o) => {
      const ev = eventMap.get(o.eventId);
      const cat = categoryMap.get(o.categoryId);
      const seats = parseSeats(o.seats);
      const b = computeOrderBreakdown(o);
      const hasTicket = TICKET_VISIBLE_STATUSES.has(o.status);
      const ticketCode = hasTicket ? makeTicketCode(o.id) : null;

      return {
        ...o,
        adminFee: b.adminFee,
        subtotal: b.subtotalTiket,
        potonganPlatform: b.potonganPlatform,
        pendapatanPlatform: b.pendapatanPlatform,
        pendapatanBersihEo: b.pendapatanBersihEo,
        isVipMember: Boolean(o.isVipMember),
        seats,
        ticketCode,
        qrPayload: hasTicket
          ? JSON.stringify({ code: ticketCode, orderId: o.id, eventId: o.eventId, qty: o.qty, seats })
          : null,
        event: ev
          ? {
              id: ev.id,
              name: ev.name,
              venue: ev.venue,
              city: ev.city,
              date: ev.date,
              time: ev.time,
              genre: ev.genre,
              poster: ev.poster,
            }
          : null,
        category: cat
          ? {
              id: cat.id,
              name: cat.name,
              price: cat.price,
            }
          : null,
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  // Shared Single Source of Truth financial calculation
  const fin = computeFinancialSnapshot({ orders: enriched });

  let pendingOrders = 0;
  let failedOrExpiredOrders = 0;
  for (const o of enriched) {
    if (o.status === "pending") pendingOrders += 1;
    else if (CANCELLED_GROUP.has(o.status)) failedOrExpiredOrders += 1;
  }

  const summary = {
    totalOrders: enriched.length,
    paidOrders: fin.paidOrders,
    paidTickets: fin.paidTickets,
    pendingOrders,
    failedOrExpiredOrders,
    totalRevenue: fin.totalRevenue,
    totalSubtotalTiket: fin.totalSubtotalTiket,
    totalAdminFees: fin.totalAdminFees,
    ticketAutoCutFee: fin.ticketAutoCutFee,
    eoNetRevenue: fin.eoNetRevenue,
  };

  const filtered = enriched.filter((o) => {
    if (statusFilter && statusFilter !== "all") {
      if (statusFilter === "cancelled_group") {
        if (!CANCELLED_GROUP.has(o.status)) return false;
      } else if (o.status !== statusFilter) {
        return false;
      }
    }
    if (eventFilter && eventFilter !== "all" && o.eventId !== eventFilter) {
      return false;
    }
    if (search) {
      const hay = `${o.id} ${o.ticketCode || ""} ${o.buyerName} ${o.buyerEmail} ${o.event?.name || ""} ${o.category?.name || ""}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return NextResponse.json({
    items,
    summary,
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
    },
    events: eventRows.map((e) => ({ id: e.id, name: e.name })),
  });
}
