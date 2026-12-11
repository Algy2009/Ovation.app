import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { events, ticketCategories, users, organizers } from "@/db/schema";
import { requireRole } from "../../_helpers";

export async function GET() {
  const { error } = await requireRole("super_admin");
  if (error) return error;

  const [eventRows, catRows, userRows, orgRows] = await Promise.all([
    db.select().from(events),
    db.select().from(ticketCategories),
    db.select({ id: users.id, name: users.name, email: users.email }).from(users),
    db.select().from(organizers),
  ]);

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const orgMap = new Map(orgRows.map((o) => [o.id, o]));

  const STATUS_ORDER = {
    pending_approval: 0,
    rejected: 1,
    draft: 2,
    published: 3,
    cancelled: 4,
  };

  const items = eventRows
    .map((e) => {
      const creatorUser = e.organizerId ? userMap.get(e.organizerId) : null;
      const creatorOrg = e.organizerId ? orgMap.get(e.organizerId) : null;
      const reviewer = e.reviewedBy ? userMap.get(e.reviewedBy) : null;
      return {
        ...e,
        categories: catRows.filter((c) => c.eventId === e.id),
        creatorName: creatorOrg?.company || creatorOrg?.name || creatorUser?.name || "Admin Ovation",
        creatorEmail: creatorOrg?.email || creatorUser?.email || "",
        reviewerName: reviewer?.name ?? null,
      };
    })
    .sort((a, b) => {
      const oa = STATUS_ORDER[a.status] ?? 9;
      const ob = STATUS_ORDER[b.status] ?? 9;
      if (oa !== ob) return oa - ob;
      return (b.submittedAt || b.date || "").localeCompare(a.submittedAt || a.date || "");
    });

  const pendingCount = items.filter((e) => e.status === "pending_approval").length;
  return NextResponse.json({ items, pendingCount });
}
