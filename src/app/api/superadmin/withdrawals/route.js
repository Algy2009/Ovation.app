import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { orders, userSubscriptions, platformWithdrawals } from "@/db/schema";
import { makeId, requireRole } from "../../_helpers";
import { computeFinancialSnapshot, revalidateAllFinancialAndEventPaths } from "@/lib/finance";

async function computeWithdrawalData() {
  const [orderRows, subRows, withdrawalRows] = await Promise.all([
    db.select().from(orders),
    db.select().from(userSubscriptions),
    db.select().from(platformWithdrawals),
  ]);

  const snap = computeFinancialSnapshot({
    orders: orderRows,
    subscriptions: subRows,
    withdrawals: withdrawalRows,
  });

  const history = [...withdrawalRows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return {
    summary: {
      ticketAutoCutFee: snap.ticketAutoCutFee,
      totalPlatformCut: snap.totalPlatformCut,
      totalAdminFees: snap.totalAdminFees,
      membershipRevenue: snap.membershipRevenue,
      grossPlatformBalance: snap.grossPlatformBalance,
      totalWithdrawn: snap.totalWithdrawn,
      availableBalance: snap.availableBalance,
      availableAutoCut: snap.availableAutoCut,
      availableMembership: snap.availableMembership,
    },
    history,
  };
}

export async function GET() {
  const { error } = await requireRole("super_admin");
  if (error) return error;

  const data = await computeWithdrawalData();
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

  const current = await computeWithdrawalData();
  const maxForSource =
    source === "auto_cut"
      ? current.summary.availableAutoCut
      : source === "membership"
        ? current.summary.availableMembership
        : current.summary.availableBalance;

  if (amount > maxForSource) {
    const label =
      source === "auto_cut"
        ? "saldo Auto-Potong Tiket"
        : source === "membership"
          ? "saldo Pendapatan VIP Pass"
          : "saldo tersedia pemilik platform";
    return NextResponse.json(
      { error: `Nominal penarikan melebihi ${label} (maks. Rp ${maxForSource.toLocaleString("id-ID")}).` },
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

  revalidateAllFinancialAndEventPaths();
  const updated = await computeWithdrawalData();
  return NextResponse.json(updated, { status: 201 });
}
