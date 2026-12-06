export const GENRES = [
  "Festival",
  "Konser Tunggal",
  "Musik Elektronik",
  "Musik Indie",
  "Orkestra",
];

export function makeId(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

const POSTER_PALETTE = ["#E4A92C", "#C9CDD3", "#8C6E2F", "#3A3A42"];

export function posterFor(seed) {
  const idx = Array.from(String(seed)).reduce((n, ch) => n + ch.charCodeAt(0), 0);
  return POSTER_PALETTE[idx % POSTER_PALETTE.length];
}

export function seedEvents() {
  return [
    {
      id: "evt_bassline",
      name: "Bassline Festival",
      venue: "GBK Ecopark",
      city: "Jakarta",
      date: "2026-11-14",
      time: "16:00",
      genre: "Musik Elektronik",
      status: "published",
      organizerId: "org_1",
      highDemand: true,
      purchaseLimit: 4,
      description:
        "Festival musik elektronik dua panggung dengan line-up lokal dan internasional.",
      categories: [
        { id: "cat_bl_presale", name: "Presale", price: 350000, quota: 500, sold: 500 },
        { id: "cat_bl_reguler", name: "Reguler", price: 475000, quota: 3000, sold: 2140 },
        { id: "cat_bl_vip", name: "VIP", price: 950000, quota: 400, sold: 205 },
      ],
    },
    {
      id: "evt_senja",
      name: "Senja Orchestra Night",
      venue: "Ciputra Artpreneur",
      city: "Jakarta",
      date: "2026-09-27",
      time: "19:30",
      genre: "Orkestra",
      status: "published",
      organizerId: "org_2",
      highDemand: false,
      purchaseLimit: 6,
      description: "Malam orkestra dengan aransemen ulang lagu-lagu era 90-an.",
      categories: [
        { id: "cat_sj_balkon", name: "Balkon", price: 250000, quota: 600, sold: 480 },
        { id: "cat_sj_lantai", name: "Lantai", price: 400000, quota: 350, sold: 350 },
      ],
    },
    {
      id: "evt_akar",
      name: "Akar Bumi",
      venue: "Lapangan D Senayan",
      city: "Jakarta",
      date: "2026-12-05",
      time: "15:00",
      genre: "Musik Indie",
      status: "draft",
      organizerId: "org_1",
      highDemand: false,
      purchaseLimit: 4,
      description: "Kumpulan musisi indie dalam satu panggung, dirilis segera.",
      categories: [
        { id: "cat_ab_early", name: "Early Bird", price: 180000, quota: 800, sold: 0 },
      ],
    },
    {
      id: "evt_pelangi",
      name: "Pelangi Sore Konser Keluarga",
      venue: "Taman Ismail Marzuki",
      city: "Jakarta",
      date: "2026-10-10",
      time: "14:00",
      genre: "Konser Tunggal",
      status: "published",
      organizerId: "org_3",
      highDemand: false,
      purchaseLimit: 8,
      description: "Konser musik anak dan keluarga dengan tema alam dan warna.",
      categories: [
        { id: "cat_ps_reguler", name: "Reguler", price: 120000, quota: 900, sold: 610 },
      ],
    },
  ];
}

export function seedOrganizers() {
  return [
    { id: "org_1", name: "Rangkai Panggung", email: "hello@rangkaipanggung.id", company: "PT Rangkai Panggung Indonesia", status: "approved", submittedAt: "2026-06-02" },
    { id: "org_2", name: "Ciputra Arts Management", email: "events@ciputraartpreneur.id", company: "Ciputra Artpreneur", status: "approved", submittedAt: "2026-05-11" },
    { id: "org_3", name: "Nada Keluarga", email: "info@nadakeluarga.id", company: "Nada Keluarga Productions", status: "approved", submittedAt: "2026-07-19" },
    { id: "org_4", name: "Suara Jalanan Kolektif", email: "kolektif@suarajalanan.id", company: "Suara Jalanan", status: "pending", submittedAt: "2026-08-20" },
    { id: "org_5", name: "Malam Puisi", email: "contact@malampuisi.id", company: "CV Malam Puisi Kreatif", status: "pending", submittedAt: "2026-08-27" },
  ];
}

export function seedOrders() {
  return [
    {
      id: "ord_1001",
      eventId: "evt_bassline",
      categoryId: "cat_bl_reguler",
      qty: 2,
      total: 950000,
      buyerName: "Dinda Ayu",
      buyerEmail: "dinda@example.com",
      status: "paid",
      createdAt: "2026-08-20T10:12:00",
      flagged: false,
    },
    {
      id: "ord_1002",
      eventId: "evt_bassline",
      categoryId: "cat_bl_vip",
      qty: 4,
      total: 3800000,
      buyerName: "Akun cepat_tiket88",
      buyerEmail: "cepattiket88@mailinator.com",
      status: "paid",
      createdAt: "2026-08-21T03:41:00",
      flagged: true,
      flagReason: "4 tiket VIP dibeli dalam 40 detik dari akun baru — pola khas calo.",
    },
    {
      id: "ord_1003",
      eventId: "evt_senja",
      categoryId: "cat_sj_lantai",
      qty: 1,
      total: 400000,
      buyerName: "Bimo Prakoso",
      buyerEmail: "bimo.p@example.com",
      status: "refund_requested",
      createdAt: "2026-08-18T14:05:00",
      flagged: false,
    },
    {
      id: "ord_1004",
      eventId: "evt_pelangi",
      categoryId: "cat_ps_reguler",
      qty: 3,
      total: 360000,
      buyerName: "Sri Wulandari",
      buyerEmail: "sriwulan@example.com",
      status: "paid",
      createdAt: "2026-08-25T09:30:00",
      flagged: false,
    },
  ];
}

export function seedRefundRequests() {
  return [
    {
      id: "rfd_1",
      orderId: "ord_1003",
      reason: "Berhalangan hadir karena keperluan keluarga mendadak.",
      status: "pending",
      createdAt: "2026-08-26T08:00:00",
    },
  ];
}

export function seedSupportTickets() {
  return [
    {
      id: "sup_1",
      buyerName: "Dinda Ayu",
      buyerEmail: "dinda@example.com",
      subject: "E-ticket belum masuk email",
      status: "open",
      createdAt: "2026-08-27T11:00:00",
      messages: [
        { from: "customer", text: "Halo, saya sudah bayar tapi e-ticket belum masuk ke email.", at: "2026-08-27T11:00:00" },
      ],
    },
    {
      id: "sup_2",
      buyerName: "Bimo Prakoso",
      buyerEmail: "bimo.p@example.com",
      subject: "Status refund Senja Orchestra Night",
      status: "open",
      createdAt: "2026-08-26T09:12:00",
      messages: [
        { from: "customer", text: "Kapan refund saya diproses ya?", at: "2026-08-26T09:12:00" },
      ],
    },
  ];
}
