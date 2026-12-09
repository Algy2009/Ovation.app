// Picks the table definitions that match the active database:
//   DATABASE_URL set   -> PostgreSQL (schema.pg.js)
//   DATABASE_URL unset -> SQLite     (schema.sqlite.js)
// Application code always imports from "@/db/schema" and never cares which.
const mod = process.env.DATABASE_URL ? await import("./schema.pg.js") : await import("./schema.sqlite.js");

export const users = mod.users;
export const organizers = mod.organizers;
export const events = mod.events;
export const ticketCategories = mod.ticketCategories;
export const orders = mod.orders;
export const refundRequests = mod.refundRequests;
export const supportTickets = mod.supportTickets;
export const supportMessages = mod.supportMessages;
export const wishlist = mod.wishlist;
export const notifications = mod.notifications;
export const subscriptionPlans = mod.subscriptionPlans;
export const userSubscriptions = mod.userSubscriptions;
export const platformWithdrawals = mod.platformWithdrawals;
