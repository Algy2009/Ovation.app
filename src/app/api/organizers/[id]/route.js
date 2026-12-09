import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { organizers, users } from "@/db/schema";
import { makeId, requireRole } from "../../_helpers";
import { sendEoCredentialsEmail } from "@/lib/mailer";

export async function PATCH(req, { params }) {
  const { error } = await requireRole("super_admin");
  if (error) return error;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (!["approved", "rejected"].includes(body?.status)) {
    return NextResponse.json({ error: "Status tidak valid." }, { status: 400 });
  }

  const [org] = await db.select().from(organizers).where(eq(organizers.id, id)).limit(1);
  if (!org) {
    return NextResponse.json({ error: "Organizer tidak ditemukan." }, { status: 404 });
  }

  await db.update(organizers).set({ status: body.status }).where(eq(organizers.id, id));

  let credentials = null;
  let emailMode = null;

  if (body.status === "approved") {
    const email = org.email.trim().toLowerCase();
    const [existingUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!existingUser) {
      const tempPassword = `OV${crypto.randomBytes(4).toString("hex")}`;
      const passwordHash = await bcrypt.hash(tempPassword, 10);
      await db.insert(users).values({
        id: makeId("usr"),
        name: org.name,
        email,
        passwordHash,
        role: "admin",
        createdAt: new Date().toISOString(),
      });

      const origin = process.env.AUTH_URL || new URL(req.url).origin;
      const mailResult = await sendEoCredentialsEmail({
        to: email,
        name: org.name,
        company: org.company,
        email,
        password: tempPassword,
        loginUrl: `${origin}/login`,
      });
      credentials = { email, password: tempPassword };
      emailMode = mailResult.mode;
    }
  }

  return NextResponse.json({ ok: true, credentials, emailMode });
}
