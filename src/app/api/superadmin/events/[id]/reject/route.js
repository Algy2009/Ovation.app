import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { events } from "@/db/schema";
import { requireRole } from "../../../../_helpers";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

export async function POST(req, { params }) {
  const { session, error } = await requireRole("super_admin");
  if (error) return error;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const rejectionReason = String(body.rejectionReason || "").trim();

  if (!rejectionReason) {
    return NextResponse.json({ error: "Alasan penolakan wajib diisi." }, { status: 400 });
  }

  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) {
    return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });
  }

  const reviewedAt = new Date().toISOString();
  await db
    .update(events)
    .set({
      status: "rejected",
      reviewedBy: session.user.id,
      reviewedAt,
      rejectionReason,
    })
    .where(eq(events.id, id));

  revalidateAllFinancialAndEventPaths(id);
  return NextResponse.json({ ok: true, status: "rejected", reviewedAt, rejectionReason });
}
