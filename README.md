# Ovation — Aplikasi Pemesanan Tiket Konser

Next.js (App Router) + Tailwind, dengan database SQLite sungguhan (Drizzle ORM)
dan autentikasi sungguhan (Auth.js / NextAuth v5, Credentials + bcrypt).

## Menjalankan di lokal

```bash
npm install --ignore-scripts
cp .env.example .env.local   # lalu isi AUTH_SECRET (lihat di bawah)
npx drizzle-kit push         # buat tabel di database SQLite lokal
node scripts/seed.mjs        # isi data contoh + akun demo
npm run dev
```

> Kenapa `--ignore-scripts`? Paket `better-sqlite3` sudah menyertakan binary
> native siap pakai untuk semua platform umum (Windows/Mac/Linux), tapi npm
> tetap mencoba mengompilasi ulang lewat `node-gyp` karena package tersebut
> punya `binding.gyp`. Kompilasi ini butuh toolchain build (Python, compiler
> C++) dan bisa gagal di banyak komputer — padahal tidak dibutuhkan sama
> sekali. `--ignore-scripts` melewati langkah itu dan langsung memakai binary
> yang sudah tersedia. Proyek ini sudah disertakan database contoh yang
> sudah di-seed (`data/ovation.db`) dan `.env.local` siap pakai, jadi 3
> langkah setelah `npm install` sebetulnya opsional — hanya diperlukan kalau
> kamu ingin reset data dari awal.

Buka http://localhost:3000.

### AUTH_SECRET

```bash
npx auth secret
```

Salin hasilnya ke `.env.local` sebagai `AUTH_SECRET=...`.
`AUTH_TRUST_HOST=true` sudah disertakan di `.env.example` — ini dibutuhkan
karena kita self-host (bukan di Vercel).

## Akun demo (dibuat oleh scripts/seed.mjs)

| Role         | Email                   | Password      |
|--------------|--------------------------|---------------|
| Admin        | admin@ovation.id         | admin123      |
| Super Admin  | superadmin@ovation.id    | super123      |
| Customer     | dinda@example.com        | customer123   |
| Customer     | bimo.p@example.com       | customer123   |
| Customer     | sriwulan@example.com     | customer123   |

Customer baru juga bisa daftar sendiri lewat halaman `/register`.

## Arsitektur data

- **Database**: SQLite (default, `data/ovation.db`, tanpa instalasi apa pun)
  **atau PostgreSQL** — otomatis memilih berdasarkan `DATABASE_URL`. Skema
  ditulis dengan Drizzle ORM di `src/db/schema.sqlite.js` dan
  `src/db/schema.pg.js` (tabelnya identik), kode aplikasi tidak peduli mana
  yang aktif. Lihat bagian "Memakai PostgreSQL" di bawah.
- **Auth**: Auth.js (NextAuth v5) dengan Credentials provider — email/password
  dicocokkan ke tabel `users` dengan bcrypt. Session pakai JWT.
- **API**: REST route handlers di `src/app/api/**`, masing-masing memverifikasi
  role lewat `auth()` sebelum baca/tulis ke database.
- **Client**: `src/lib/store.js` adalah cache di sisi client yang fetch ke API
  di atas — komponen halaman (admin, super admin, customer) memanggil method
  yang sama seperti sebelumnya (`addEvent`, `createOrder`, dst), sekarang
  method-method itu benar-benar menulis ke database lewat API.

## Memakai PostgreSQL

Default-nya SQLite. Untuk pindah ke Postgres (disarankan untuk production):

```bash
docker compose up -d                       # Postgres lokal (atau pakai server Postgres kamu sendiri)
# di .env.local:
# DATABASE_URL=postgres://ovation:ovation@localhost:5432/ovation
npx drizzle-kit push                       # buat tabel (atau: npx drizzle-kit migrate)
node scripts/seed.mjs                      # opsional: isi data contoh + akun demo
npm run dev
```

Hapus/kosongkan `DATABASE_URL` untuk kembali ke SQLite. Berkas migrasi siap
pakai ada di `drizzle/pg/` dan `drizzle/sqlite/`.

Pemesanan tiket memakai satu `UPDATE` atomik untuk menahan stok, jadi tiket
terakhir tidak bisa terjual dua kali walau banyak pembeli menekan "beli"
bersamaan (diuji: 12 pembeli serentak untuk 3 tiket -> tepat 3 berhasil).

## Keamanan akses

- **Halaman** `/admin`, `/superadmin`, `/account`, dan checkout dijaga di server
  oleh `src/proxy.js` (nama baru untuk *middleware* di Next 16): belum login ->
  diarahkan ke `/login`; peran salah -> diarahkan ke beranda perannya.
- **API** tetap memeriksa peran di setiap route.
- **Upload poster** (`/api/uploads`, hanya admin): tipe file dicek dari isi
  file (bukan nama), maks. 3 MB, disimpan di `data/uploads/`.

## Pembayaran (Midtrans)

Alur: checkout membuat pesanan berstatus **menunggu pembayaran** dan menahan
stok selama 15 menit -> customer membayar -> status berubah **lunas** dan e-tiket
terbit. Bila waktu habis, dibatalkan, atau gagal, stok otomatis dikembalikan.

- **Tanpa kunci Midtrans** (default): aplikasi memakai *mode simulasi* — ada
  panel untuk menyimulasikan bayar berhasil/gagal. Cocok untuk demo.
- **Dengan Midtrans**: daftar di https://dashboard.sandbox.midtrans.com, ambil
  *Server Key* (Settings > Access Keys), lalu isi di `.env.local`:
  ```
  MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxx
  MIDTRANS_IS_PRODUCTION=false
  ```
  Restart server. Tombol "Bayar sekarang" akan membuka halaman pembayaran
  Midtrans (QRIS, VA, e-wallet, kartu). Simulasi otomatis nonaktif.
- **Webhook**: di dashboard Midtrans (Settings > Payment > Notification URL)
  isi `https://DOMAIN-KAMU/api/payments/midtrans/notification`. Webhook
  diverifikasi dengan signature SHA-512. Di localhost webhook tidak bisa
  masuk, tapi halaman tiket otomatis mengecek status ke Midtrans tiap 5 detik
  (dan ada tombol "Saya sudah bayar, cek status"), jadi tetap bisa dicoba.
- Untuk production: pakai Server Key production dan `MIDTRANS_IS_PRODUCTION=true`.

> Sudah punya database dari versi sebelumnya? Jalankan `npx drizzle-kit push`
> untuk menambah kolom pembayaran, atau reset dengan `node scripts/seed.mjs`.

## Aturan event

Event baru selalu berupa draf. Event hanya bisa ditayangkan bila punya minimal
satu kategori tiket dan tanggalnya belum lewat.

## Yang masih disengaja belum ada

- **Pengajuan event organizer oleh pengguna** — daftar organizer saat ini hanya
  data contoh yang disetujui/ditolak Super Admin; belum ada formulir
  pendaftarannya untuk publik.
- **Pengiriman email** (e-tiket, notifikasi) — notifikasi saat ini hanya di dalam
  aplikasi.
- **Penyimpanan poster di cloud** — file poster disimpan di disk server
  (`data/uploads/`). Bila di-deploy ke platform dengan disk sementara (mis.
  serverless), ganti ke object storage seperti S3.
