// PostgreSQL schema — mirrors schema.sqlite.js table-for-table.
import { pgTable, text, integer, boolean } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("customer"),
  createdAt: text("created_at").notNull(),
});

export const organizers = pgTable("organizers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company").notNull(),
  status: text("status").notNull().default("pending"),
  submittedAt: text("submitted_at").notNull(),
});

export const events = pgTable("events", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  venue: text("venue").notNull(),
  city: text("city").notNull(),
  date: text("date").notNull(),
  time: text("time"),
  genre: text("genre").notNull(),
  status: text("status").notNull().default("draft"),
  organizerId: text("organizer_id"),
  highDemand: boolean("high_demand").notNull().default(false),
  purchaseLimit: integer("purchase_limit").notNull().default(4),
  presaleStartAt: text("presale_start_at"),
  submittedAt: text("submitted_at"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: text("reviewed_at"),
  rejectionReason: text("rejection_reason"),
  cancelReason: text("cancel_reason"),
  description: text("description"),
  poster: text("poster"),
});

export const ticketCategories = pgTable("ticket_categories", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull(),
  name: text("name").notNull(),
  price: integer("price").notNull(),
  quota: integer("quota").notNull(),
  sold: integer("sold").notNull().default(0),
});

export const orders = pgTable("orders", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull(),
  categoryId: text("category_id").notNull(),
  qty: integer("qty").notNull(),
  adminFee: integer("admin_fee").notNull().default(0),
  total: integer("total").notNull(),
  seats: text("seats"),
  buyerName: text("buyer_name").notNull(),
  buyerEmail: text("buyer_email").notNull(),
  status: text("status").notNull().default("paid"),
  createdAt: text("created_at").notNull(),
  flagged: boolean("flagged").notNull().default(false),
  flagReason: text("flag_reason"),
  paymentExpiresAt: text("payment_expires_at"),
  paymentMethod: text("payment_method"),
  paymentRef: text("payment_ref"),
  checkedInAt: text("checked_in_at"),
  isVipMember: boolean("is_vip_member").notNull().default(false),
});

export const refundRequests = pgTable("refund_requests", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  reason: text("reason").notNull(),
  refundType: text("refund_type").notNull().default("full"),
  refundAmount: integer("refund_amount"),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
});

export const supportTickets = pgTable("support_tickets", {
  id: text("id").primaryKey(),
  buyerName: text("buyer_name").notNull(),
  buyerEmail: text("buyer_email").notNull(),
  subject: text("subject").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: text("created_at").notNull(),
});

export const supportMessages = pgTable("support_messages", {
  id: text("id").primaryKey(),
  ticketId: text("ticket_id").notNull(),
  from: text("from").notNull(),
  text: text("text").notNull(),
  at: text("at").notNull(),
});

export const wishlist = pgTable("wishlist", {
  id: text("id").primaryKey(),
  buyerEmail: text("buyer_email").notNull(),
  eventId: text("event_id").notNull(),
});

export const notifications = pgTable("notifications", {
  id: text("id").primaryKey(),
  toEmail: text("to_email").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const subscriptionPlans = pgTable("subscription_plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  durationDays: integer("duration_days").notNull(),
  price: integer("price").notNull(),
  benefits: text("benefits").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const userSubscriptions = pgTable("user_subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  planId: text("plan_id").notNull(),
  orderId: text("order_id").notNull().unique(),
  pricePaid: integer("price_paid").notNull(),
  status: text("status").notNull().default("pending"),
  startedAt: text("started_at"),
  expiredAt: text("expired_at"),
  createdAt: text("created_at").notNull(),
  paymentMethod: text("payment_method"),
  paymentRef: text("payment_ref"),
});

export const platformWithdrawals = pgTable("platform_withdrawals", {
  id: text("id").primaryKey(),
  amount: integer("amount").notNull(),
  bankName: text("bank_name").notNull(),
  accountNumber: text("account_number").notNull(),
  accountHolder: text("account_holder").notNull(),
  source: text("source").notNull().default("all"),
  status: text("status").notNull().default("completed"),
  notes: text("notes"),
  requestedBy: text("requested_by").notNull(),
  createdAt: text("created_at").notNull(),
});
