import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { subscriptionPlans, userSubscriptions, users } from "@/db/schema";
import { requireRole } from "../../_helpers";
import { ensureDefaultPlans, expireStaleSubscriptions } from "@/lib/subscriptions";

export async function GET(req) {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  await ensureDefaultPlans();
  await expireStaleSubscriptions();

  const url = new URL(req.url);
  const statusFilter = (url.searchParams.get("status") || "all").trim();
  const search = (url.searchParams.get("search") || "").trim().toLowerCase();
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "10", 10) || 10));

  const [subs, userRows, planRows] = await Promise.all([
    db.select().from(userSubscriptions),
    db.select({ id: users.id, name: users.name, email: users.email }).from(users),
    db.select().from(subscriptionPlans),
  ]);

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const planMap = new Map(planRows.map((p) => [p.id, p]));

  const enriched = subs
    .map((s) => {
      const u = userMap.get(s.userId);
      const p = planMap.get(s.planId);
      return {
        ...s,
        userName: u?.name ?? "—",
        userEmail: u?.email ?? "—",
        planName: p?.name ?? s.planId,
        durationDays: p?.durationDays ?? 30,
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const activeUserIds = new Set();
  let totalRevenue = 0;
  for (const s of enriched) {
    if (s.status === "active") {
      activeUserIds.add(s.userId);
    }
    if (s.status === "active" || s.status === "expired") {
      totalRevenue += s.pricePaid;
    }
  }

  const filtered = enriched.filter((s) => {
    if (statusFilter !== "all" && s.status !== statusFilter) return false;
    if (search) {
      const hay = `${s.orderId} ${s.userName} ${s.userEmail} ${s.planName}`.toLowerCase();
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
    summary: {
      activeMembers: activeUserIds.size,
      totalTransactions: enriched.length,
      totalRevenue,
    },
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
    },
  });
}
