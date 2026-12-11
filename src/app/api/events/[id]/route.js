import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { events, ticketCategories } from "@/db/schema";
import { requireRole } from "../../_helpers";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

const CRUCIAL_FIELDS = ["name", "venue", "city", "date", "time", "genre", "description", "poster", "purchaseLimit"];

async function loadEvent(id) {
  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) return null;
  const categories = await db.select().from(ticketCategories).where(eq(ticketCategories.eventId, id));
  return { ...event, categories };
}

export async function GET(_req, { params }) {
  const { id } = await params;
  const event = await loadEvent(id);
  if (!event) return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });

  const session = await auth();
  const isStaff = session?.user?.role === "admin" || session?.user?.role === "super_admin";
  if (!isStaff && event.status !== "published") {
    return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json(event);
}

export async function PATCH(req, { params }) {
  const { session, error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  if (session.user.role === "admin" && ["published", "approved"].includes(body.status)) {
    return NextResponse.json(
      { error: "Hanya Superadmin yang dapat menayangkan event. Silakan ajukan persetujuan terlebih dahulu." },
      { status: 403 }
    );
  }

  const patch = {};
  for (const key of [
    "name", "venue", "city", "date", "time", "genre", "status",
    "description", "poster", "highDemand", "purchaseLimit", "presaleStartAt",
  ]) {
    if (key in body) patch[key] = body[key];
  }
  if ("purchaseLimit" in patch) patch.purchaseLimit = Number(patch.purchaseLimit) || 1;
  if ("highDemand" in patch) patch.highDemand = !!patch.highDemand;

  const current = await loadEvent(id);
  if (!current) return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });

  // If Admin edits crucial fields on an already published event, send back to pending_approval for re-review.
  if (session.user.role === "admin" && current.status === "published") {
    const editedCrucial = CRUCIAL_FIELDS.some((k) => k in patch && patch[k] !== current[k]);
    if (editedCrucial) {
      patch.status = "pending_approval";
      patch.submittedAt = new Date().toISOString();
      patch.rejectionReason = null;
    }
  }

  const merged = { ...current, ...patch };
  if (merged.status === "published") {
    if (current.categories.length === 0) {
      return NextResponse.json({ error: "Tambahkan minimal satu kategori tiket sebelum menayangkan event." }, { status: 400 });
    }
    if (merged.date < new Date().toISOString().slice(0, 10)) {
      return NextResponse.json({ error: "Tanggal event sudah lewat, tidak bisa ditayangkan." }, { status: 400 });
    }
  }

  await db.update(events).set(patch).where(eq(events.id, id));
  revalidateAllFinancialAndEventPaths(id);
  const event = await loadEvent(id);
  return NextResponse.json(event);
}

export async function DELETE(_req, { params }) {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const { id } = await params;
  await db.delete(ticketCategories).where(eq(ticketCategories.eventId, id));
  await db.delete(events).where(eq(events.id, id));
  revalidateAllFinancialAndEventPaths(id);
  return NextResponse.json({ ok: true });
}
