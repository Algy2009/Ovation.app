import bcrypt from "bcryptjs";

// Load .env.local so DATABASE_URL (Postgres) is honoured when set.
try {
  process.loadEnvFile(".env.local");
} catch {}

const { db, dialect } = await import("../src/db/client.js");
const schema = await import("../src/db/schema.js");
console.log(`Seeding ${dialect === "pg" ? "PostgreSQL" : "SQLite"} database...`);

function id(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
function hash(pw) {
  return bcrypt.hashSync(pw, 10);
}
const now = () => new Date().toISOString();
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const daysAgo = (n, time = "10:00:00") => `${inDays(-n)}T${time}`;

async function main() {
  console.log("Clearing existing data...");
  await db.delete(schema.notifications);
  await db.delete(schema.wishlist);
  await db.delete(schema.supportMessages);
  await db.delete(schema.supportTickets);
  await db.delete(schema.refundRequests);
  await db.delete(schema.orders);
  await db.delete(schema.ticketCategories);
  await db.delete(schema.events);
  await db.delete(schema.organizers);
  await db.delete(schema.users);

  console.log("Seeding users...");
  const demoUsers = [
    { name: "Admin Operasional", email: "admin@ovation.id", password: "admin123", role: "admin" },
    { name: "Rangga Wibawa", email: "superadmin@ovation.id", password: "super123", role: "super_admin" },
    { name: "Dinda Ayu", email: "dinda@example.com", password: "customer123", role: "customer" },
    { name: "Bimo Prakoso", email: "bimo.p@example.com", password: "customer123", role: "customer" },
    { name: "Sri Wulandari", email: "sriwulan@example.com", password: "customer123", role: "customer" },
  ];
  for (const u of demoUsers) {
    await db.insert(schema.users)
      .values({ id: id("usr"), name: u.name, email: u.email, passwordHash: hash(u.password), role: u.role, createdAt: now() })
      ;
  }

  console.log("Seeding organizers...");
  const organizers = [
    { id: "org_1", name: "Rangkai Panggung", email: "hello@rangkaipanggung.id", company: "PT Rangkai Panggung Indonesia", status: "approved", submittedAt: "2026-06-02" },
    { id: "org_2", name: "Ciputra Arts Management", email: "events@ciputraartpreneur.id", company: "Ciputra Artpreneur", status: "approved", submittedAt: "2026-05-11" },
    { id: "org_3", name: "Nada Keluarga", email: "info@nadakeluarga.id", company: "Nada Keluarga Productions", status: "approved", submittedAt: "2026-07-19" },
    { id: "org_4", name: "Suara Jalanan Kolektif", email: "kolektif@suarajalanan.id", company: "Suara Jalanan", status: "pending", submittedAt: "2026-08-20" },
    { id: "org_5", name: "Malam Puisi", email: "contact@malampuisi.id", company: "CV Malam Puisi Kreatif", status: "pending", submittedAt: "2026-08-27" },
  ];
  for (const o of organizers) await db.insert(schema.organizers).values(o);

  console.log("Seeding events & categories...");
  const eventsSeed = [
    {
      id: "evt_bassline", name: "Bassline Festival", venue: "GBK Ecopark", city: "Jakarta",
      date: inDays(45), time: "16:00", genre: "Musik Elektronik", status: "published",
      organizerId: "org_1", highDemand: true, purchaseLimit: 4,
      description: "Festival musik elektronik dua panggung dengan line-up lokal dan internasional.",
      categories: [
        { id: "cat_bl_presale", name: "Presale", price: 350000, quota: 500, sold: 500 },
        { id: "cat_bl_reguler", name: "Reguler", price: 475000, quota: 3000, sold: 2140 },
        { id: "cat_bl_vip", name: "VIP", price: 950000, quota: 400, sold: 205 },
      ],
    },
    {
      id: "evt_senja", name: "Senja Orchestra Night", venue: "Ciputra Artpreneur", city: "Jakarta",
      date: inDays(20), time: "19:30", genre: "Orkestra", status: "published",
      organizerId: "org_2", highDemand: false, purchaseLimit: 6,
      description: "Malam orkestra dengan aransemen ulang lagu-lagu era 90-an.",
      categories: [
        { id: "cat_sj_balkon", name: "Balkon", price: 250000, quota: 600, sold: 480 },
        { id: "cat_sj_lantai", name: "Lantai", price: 400000, quota: 350, sold: 350 },
      ],
    },
    {
      id: "evt_akar", name: "Akar Bumi", venue: "Lapangan D Senayan", city: "Jakarta",
      date: inDays(60), time: "15:00", genre: "Musik Indie", status: "draft",
      organizerId: "org_1", highDemand: false, purchaseLimit: 4,
      description: "Kumpulan musisi indie dalam satu panggung, dirilis segera.",
      categories: [{ id: "cat_ab_early", name: "Early Bird", price: 180000, quota: 800, sold: 0 }],
    },
    {
      id: "evt_pelangi", name: "Pelangi Sore Konser Keluarga", venue: "Taman Ismail Marzuki", city: "Jakarta",
      date: inDays(30), time: "14:00", genre: "Konser Tunggal", status: "published",
      organizerId: "org_3", highDemand: false, purchaseLimit: 8,
      description: "Konser musik anak dan keluarga dengan tema alam dan warna.",
      categories: [{ id: "cat_ps_reguler", name: "Reguler", price: 120000, quota: 900, sold: 610 }],
    },
  ];
  for (const e of eventsSeed) {
    const { categories, ...eventRow } = e;
    await db.insert(schema.events).values(eventRow);
    for (const c of categories) await db.insert(schema.ticketCategories).values({ ...c, eventId: e.id });
  }

  console.log("Seeding orders...");
  const ordersSeed = [
    { id: "ord_1001", eventId: "evt_bassline", categoryId: "cat_bl_reguler", qty: 2, total: 950000, buyerName: "Dinda Ayu", buyerEmail: "dinda@example.com", status: "paid", createdAt: daysAgo(6, "10:12:00"), flagged: false },
    { id: "ord_1002", eventId: "evt_bassline", categoryId: "cat_bl_vip", qty: 4, total: 3800000, buyerName: "Akun cepat_tiket88", buyerEmail: "cepattiket88@mailinator.com", status: "paid", createdAt: daysAgo(5, "03:41:00"), flagged: true, flagReason: "4 tiket VIP dibeli dalam 40 detik dari akun baru — pola khas calo." },
    { id: "ord_1003", eventId: "evt_senja", categoryId: "cat_sj_lantai", qty: 1, total: 400000, buyerName: "Bimo Prakoso", buyerEmail: "bimo.p@example.com", status: "refund_requested", createdAt: daysAgo(8, "14:05:00"), flagged: false },
    { id: "ord_1004", eventId: "evt_pelangi", categoryId: "cat_ps_reguler", qty: 3, total: 360000, buyerName: "Sri Wulandari", buyerEmail: "sriwulan@example.com", status: "paid", createdAt: daysAgo(2, "09:30:00"), flagged: false },
  ];
  for (const o of ordersSeed) await db.insert(schema.orders).values(o);

  console.log("Seeding refund requests...");
  await db.insert(schema.refundRequests).values({
    id: "rfd_1", orderId: "ord_1003", reason: "Berhalangan hadir karena keperluan keluarga mendadak.",
    status: "pending", createdAt: daysAgo(3, "08:00:00"),
  });

  console.log("Seeding support tickets...");
  const ticketsSeed = [
    { id: "sup_1", buyerName: "Dinda Ayu", buyerEmail: "dinda@example.com", subject: "E-ticket belum masuk email", status: "open", createdAt: daysAgo(1, "11:00:00"), messages: [{ from: "customer", text: "Halo, saya sudah bayar tapi e-ticket belum masuk ke email.", at: daysAgo(1, "11:00:00") }] },
    { id: "sup_2", buyerName: "Bimo Prakoso", buyerEmail: "bimo.p@example.com", subject: "Status refund Senja Orchestra Night", status: "open", createdAt: daysAgo(2, "09:12:00"), messages: [{ from: "customer", text: "Kapan refund saya diproses ya?", at: daysAgo(2, "09:12:00") }] },
  ];
  for (const t of ticketsSeed) {
    const { messages, ...ticketRow } = t;
    await db.insert(schema.supportTickets).values(ticketRow);
    for (const m of messages) await db.insert(schema.supportMessages).values({ id: id("msg"), ticketId: t.id, ...m });
  }

  console.log("Done. Demo accounts:");
  console.table(demoUsers.map((u) => ({ role: u.role, email: u.email, password: u.password })));
}

await main();

// Flush everything to the main database file before exiting. SQLite runs in WAL
// mode, so without a checkpoint the freshly seeded rows can sit only in the
// -wal side file (and get lost if that file is deleted or not copied along).
if (dialect === "sqlite") {
  db.$client.pragma("wal_checkpoint(TRUNCATE)");
  db.$client.close();
} else {
  await db.$client.end();
}
process.exit(0);
