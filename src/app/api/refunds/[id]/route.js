import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { refundRequests, orders, notifications } from "@/db/schema";
import { makeId, requireRole } from "../../_helpers";
import { releaseStock } from "@/lib/payments";
import { revalidateAllFinancialAndEventPaths } from "@/lib/finance";

export async function PATCH(req, { params }) {
  const { error } = await requireRole("super_admin");
  if (error) return error;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (!["approved", "rejected"].includes(body?.status)) {
    return NextResponse.json({ error: "Status tidak valid." }, { status: 400 });
  }

  const [refund] = await db.select().from(refundRequests).where(eq(refundRequests.id, id)).limit(1);
  if (!refund) return NextResponse.json({ error: "Permintaan tidak ditemukan." }, { status: 404 });

  const [order] = await db.select().from(orders).where(eq(orders.id, refund.orderId)).limit(1);

  let refundType = "full";
  let refundAmount = order?.total ?? 0;

  if (body.status === "approved" && order) {
    refundType = body.refundType === "partial" ? "partial" : "full";
    if (refundType === "partial") {
      const parsed = Math.round(Number(body.refundAmount));
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= order.total) {
        return NextResponse.json(
          { error: `Nominal refund sebagian harus antara Rp 1 dan Rp ${(order.total - 1).toLocaleString("id-ID")}.` },
          { status: 400 }
        );
      }
      refundAmount = parsed;
    } else {
      refundAmount = order.total;
    }
  }

  await db
    .update(refundRequests)
    .set({
      status: body.status,
      ...(body.status === "approved" ? { refundType, refundAmount } : {}),
    })
    .where(eq(refundRequests.id, id));

  await db
    .update(orders)
    .set({ status: body.status === "approved" ? "refunded" : "paid" })
    .where(eq(orders.id, refund.orderId));

  if (body.status === "approved" && order) {
    await releaseStock(order.categoryId, order.qty);
  }

  if (order) {
    const labelType = refundType === "partial" ? "sebagian" : "penuh";
    await db.insert(notifications).values({
      id: makeId("ntf"),
      toEmail: order.buyerEmail,
      message:
        body.status === "approved"
          ? `Refund ${labelType} sebesar Rp ${refundAmount.toLocaleString("id-ID")} untuk pesanan ${order.id} disetujui dan sedang diproses.`
          : `Permintaan refund untuk pesanan ${order.id} ditolak.`,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  revalidateAllFinancialAndEventPaths(order?.eventId ?? null);
  return NextResponse.json({ ok: true, refundType, refundAmount });
}
