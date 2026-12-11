import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { events, ticketCategories } from "@/db/schema";
import { makeId, requireRole } from "../_helpers";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

async function withCategories(eventRows) {
  const allCategories = await db.select().from(ticketCategories);
  return eventRows.map((e) => ({
    ...e,
    categories: allCategories.filter((c) => c.eventId === e.id),
  }));
}

export async function GET() {
  const session = await auth();
  const isStaff = session?.user?.role === "admin" || session?.user?.role === "super_admin";

  const rows = await db.select().from(events);
  const visible = isStaff ? rows : rows.filter((e) => e.status === "published");
  const withCats = await withCategories(visible);
  return NextResponse.json(withCats);
}

export async function POST(req) {
  const { session, error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const body = await req.json().catch(() => null);
  if (!body?.name || !body?.venue || !body?.date) {
    return NextResponse.json({ error: "Nama, venue, dan tanggal wajib diisi." }, { status: 400 });
  }

  if (session.user.role === "admin" && ["published", "approved"].includes(body.status)) {
    return NextResponse.json(
      { error: "Admin tidak dapat langsung menayangkan event. Simpan sebagai draf lalu ajukan persetujuan Superadmin." },
      { status: 403 }
    );
  }
  if (body.status === "published") {
    return NextResponse.json(
      { error: "Event baru belum punya kategori tiket. Simpan sebagai draf dulu, tambahkan kategori, lalu ajukan persetujuan." },
      { status: 400 }
    );
  }
  if (body.date < new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: "Tanggal event sudah lewat." }, { status: 400 });
  }

  const id = makeId("evt");
  await db.insert(events).values({
    id,
    name: body.name,
    venue: body.venue,
    city: body.city ?? "",
    date: body.date,
    time: body.time ?? "",
    genre: body.genre ?? "Festival",
    status: "draft",
    organizerId: body.organizerId ?? session.user.id,
    highDemand: !!body.highDemand,
    purchaseLimit: Number(body.purchaseLimit) || 4,
    presaleStartAt: body.presaleStartAt || null,
    description: body.description ?? "",
    poster: body.poster ?? null,
  });

  revalidateAllFinancialAndEventPaths(id);
  return NextResponse.json({ id }, { status: 201 });
}
