import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { events, ticketCategories } from "@/db/schema";
import { requireRole } from "../../../../_helpers";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

export async function POST(_req, { params }) {
  const { session, error } = await requireRole("super_admin");
  if (error) return error;

  const { id } = await params;
  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) {
    return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });
  }

  const categories = await db.select().from(ticketCategories).where(eq(ticketCategories.eventId, id));
  if (categories.length === 0) {
    return NextResponse.json(
      { error: "Event belum memiliki kategori tiket, tidak dapat ditayangkan." },
      { status: 400 }
    );
  }

  const reviewedAt = new Date().toISOString();
  await db
    .update(events)
    .set({
      status: "published",
      reviewedBy: session.user.id,
      reviewedAt,
      rejectionReason: null,
    })
    .where(eq(events.id, id));

  revalidateAllFinancialAndEventPaths(id);
  return NextResponse.json({ ok: true, status: "published", reviewedAt });
}
