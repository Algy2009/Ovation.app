import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { orders, userSubscriptions, platformWithdrawals } from "@/db/schema";
import { makeId, requireRole } from "../../_helpers";

const COUNTED_TICKET_STATUSES = new Set(["paid", "checked_in"]);
const PLATFORM_CUT_RATE = 0.05;

async function computeSummary() {
  const [orderRows, subRows, withdrawalRows] = await Promise.all([
    db.select().from(orders),
    db.select().from(userSubscriptions),
    db.select().from(platformWithdrawals),
  ]);

  let ticketAutoCutFee = 0;
  for (const o of orderRows) {
    if (!COUNTED_TICKET_STATUSES.has(o.status)) continue;
    const adminFee = o.adminFee ?? 0;
    const subtotal = Math.max(0, o.total - adminFee);
    const organizerCut = Math.round(subtotal * PLATFORM_CUT_RATE);
    ticketAutoCutFee += organizerCut + adminFee;
  }

  let membershipRevenue = 0;
  for (const s of subRows) {
    if (s.status === "active" || s.status === "expired") {
      membershipRevenue += s.pricePaid;
    }
  }

  const grossPlatformBalance = ticketAutoCutFee + membershipRevenue;
  const totalWithdrawn = withdrawalRows.reduce((sum, w) => sum + w.amount, 0);
  const availableBalance = Math.max(0, grossPlatformBalance - totalWithdrawn);

  const history = [...withdrawalRows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return {
    summary: {
      ticketAutoCutFee,
      membershipRevenue,
      grossPlatformBalance,
      totalWithdrawn,
      availableBalance,
    },
    history,
  };
}

export async function GET() {
  const { error } = await requireRole("super_admin");
  if (error) return error;

  const data = await computeSummary();
  return NextResponse.json(data);
}

export async function POST(req) {
  const { session, error } = await requireRole("super_admin");
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const amount = Math.round(Number(body.amount));
  const bankName = String(body.bankName || "").trim();
  const accountNumber = String(body.accountNumber || "").trim();
  const accountHolder = String(body.accountHolder || "").trim();
  const source = ["all", "auto_cut", "membership"].includes(body.source) ? body.source : "all";
  const notes = String(body.notes || "").trim() || null;

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Nominal penarikan harus lebih dari 0." }, { status: 400 });
  }
  if (!bankName || !accountNumber || !accountHolder) {
    return NextResponse.json({ error: "Nama bank, nomor rekening, dan atas nama wajib diisi." }, { status: 400 });
  }

  const current = await computeSummary();
  if (amount > current.summary.availableBalance) {
    return NextResponse.json(
      { error: "Nominal penarikan melebihi saldo pemilik platform yang tersedia." },
      { status: 400 }
    );
  }

  await db.insert(platformWithdrawals).values({
    id: makeId("wd"),
    amount,
    bankName,
    accountNumber,
    accountHolder,
    source,
    status: "completed",
    notes,
    requestedBy: session.user.email,
    createdAt: new Date().toISOString(),
  });

  const updated = await computeSummary();
  return NextResponse.json(updated, { status: 201 });
}
