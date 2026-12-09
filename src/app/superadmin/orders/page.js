"use client";

import OrderHistoryView from "@/components/OrderHistoryView";

export default function SuperAdminOrdersPage() {
  return <OrderHistoryView isSuperAdmin={true} />;
}
