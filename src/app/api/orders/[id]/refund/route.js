import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, refundRequests, notifications } from "@/db/schema";
import { makeId, requireRole } from "../../../_helpers";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

// Only Admin / Promotor (or Super Admin) may initiate a ticket refund.
export async function POST(req, { params }) {
  const { error } = await requireRole("admin", "super_admin");
  if (error) return error;

  const { id: orderId } = await params;
  const body = await req.json().catch(() => ({}));
  const reason = body?.reason?.trim();
  if (!reason) return NextResponse.json({ error: "Alasan refund wajib diisi." }, { status: 400 });

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (order.status !== "paid") {
    return NextResponse.json({ error: "Hanya pesanan berstatus Lunas yang dapat diajukan refund." }, { status: 400 });
  }

  const refundType = body.refundType === "partial" ? "partial" : "full";
  let refundAmount = order.total;
  if (refundType === "partial") {
    const parsed = Math.round(Number(body.refundAmount));
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= order.total) {
      return NextResponse.json(
        { error: `Nominal refund sebagian harus antara Rp 1 dan Rp ${(order.total - 1).toLocaleString("id-ID")}.` },
        { status: 400 }
      );
    }
    refundAmount = parsed;
  }

  const now = new Date().toISOString();
  await db.update(orders).set({ status: "refund_requested" }).where(eq(orders.id, orderId));
  await db.insert(refundRequests).values({
    id: makeId("rfd"),
    orderId,
    reason,
    refundType,
    refundAmount,
    status: "pending",
    createdAt: now,
  });

  await db.insert(notifications).values({
    id: makeId("ntf"),
    toEmail: order.buyerEmail,
    message: `Promotor mengajukan refund (${refundType === "partial" ? "sebagian" : "penuh"}) untuk pesanan ${order.id}. Menunggu persetujuan Superadmin.`,
    read: false,
    createdAt: now,
  });

  revalidateAllFinancialAndEventPaths(order.eventId);
  return NextResponse.json({ ok: true });
}
