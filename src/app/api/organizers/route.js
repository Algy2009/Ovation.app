import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { organizers, users } from "@/db/schema";
import { makeId, requireRole } from "../_helpers";

export async function GET() {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;
  const rows = await db.select().from(organizers);
  return NextResponse.json(rows);
}

// Public EO registration endpoint
export async function POST(req) {
  const body = await req.json().catch(() => null);
  const name = String(body?.name || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  const company = String(body?.company || "").trim();

  if (!name || !email || !company) {
    return NextResponse.json({ error: "Nama PIC, email, dan nama perusahaan wajib diisi." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
  }

  const [existingUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existingUser) {
    return NextResponse.json({ error: "Email ini sudah terdaftar sebagai akun." }, { status: 409 });
  }

  const [existingOrg] = await db.select().from(organizers).where(eq(organizers.email, email)).limit(1);
  if (existingOrg && existingOrg.status === "pending") {
    return NextResponse.json({ error: "Pengajuan dengan email ini sedang menunggu verifikasi." }, { status: 409 });
  }

  const id = makeId("org");
  await db.insert(organizers).values({
    id,
    name,
    email,
    company,
    status: "pending",
    submittedAt: new Date().toISOString().slice(0, 10),
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
