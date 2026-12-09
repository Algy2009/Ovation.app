"use client";

import OrderHistoryView from "@/components/OrderHistoryView";

export default function AdminOrdersPage() {
  return <OrderHistoryView isSuperAdmin={false} />;
}
