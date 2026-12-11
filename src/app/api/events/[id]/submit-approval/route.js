import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { events, ticketCategories } from "@/db/schema";
import { requireRole } from "../../../_helpers";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

export async function POST(_req, { params }) {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const { id } = await params;
  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) {
    return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });
  }

  if (!["draft", "rejected"].includes(event.status)) {
    return NextResponse.json(
      { error: "Hanya event berstatus draf atau ditolak yang dapat diajukan untuk persetujuan." },
      { status: 400 }
    );
  }

  const categories = await db.select().from(ticketCategories).where(eq(ticketCategories.eventId, id));
  if (categories.length === 0) {
    return NextResponse.json(
      { error: "Tambahkan minimal 1 kategori tiket sebelum mengajukan persetujuan Superadmin." },
      { status: 400 }
    );
  }

  if (event.date < new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: "Tanggal event sudah lewat, perbarui tanggal terlebih dahulu." }, { status: 400 });
  }

  const submittedAt = new Date().toISOString();
  await db
    .update(events)
    .set({
      status: "pending_approval",
      submittedAt,
      rejectionReason: null,
    })
    .where(eq(events.id, id));

  revalidateAllFinancialAndEventPaths(id);
  return NextResponse.json({ ok: true, status: "pending_approval", submittedAt });
}
