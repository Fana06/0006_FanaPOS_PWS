# FanaPOS — Web Kasir UMKM & AI Assistant (`0006_FanaPOS_PWS`)

Aplikasi web point-of-sale (kasir) UMKM untuk project akhir mata kuliah **Pengembangan Web Service (PWS)**. Project ini berisi frontend web, Next.js Proxy Gateway (validasi JWT & rate limiter), dokumentasi Swagger UI (`/api-docs`), dan fitur chatbot AI (OpenRouter), yang terhubung ke REST API Express.js + PostgreSQL (`0006_API_FanaPOS`).

## Link Project

- **GitHub Web & Gateway (PWS)**: https://github.com/Fana06/0006_FanaPOS_PWS
- **GitHub Backend REST API**: https://github.com/Fana06/0006_API_FanaPOS
- **Vercel Web (Live)**: https://0006-fana-pos-pws.vercel.app
- **Vercel Backend API (Live)**: https://0006-api-fana-pos.vercel.app
- **Health Check Gateway**: https://0006-fana-pos-pws.vercel.app/api/gateway/health
- **Swagger UI**: https://0006-fana-pos-pws.vercel.app/api-docs (JSON: `/api/openapi.json`)
- **ERD & Use Case (Google Docs)**: https://docs.google.com/document/d/1NLFtd1ywDM8LYOtWkAKnVRvhzuY3EUGX/edit?usp=sharing&ouid=100526897891399418510&rtpof=true&sd=true (file lokal: [docs/FanaPOS_ERD_dan_UseCase.docx](docs/FanaPOS_ERD_dan_UseCase.docx))
- **Postman Collection**: [docs/FanaPOS_UCP2.postman_collection.json](docs/FanaPOS_UCP2.postman_collection.json)

## Arsitektur Singkat

Semua request dari browser atau Postman masuk ke Next.js dulu (`src/proxy.ts`) untuk dicek token JWT dan batas rate limit-nya (60 req/menit), baru diteruskan ke backend Express.js di Vercel yang terhubung ke PostgreSQL Supabase.

```text
Browser / Swagger UI / Postman
        │
        ▼
Next.js Web & Proxy Gateway (0006_FanaPOS_PWS)
  ├── src/proxy.ts          -> Cek Bearer JWT, rate limit (429), header gateway
  ├── /api/pos/[...path]    -> Teruskan request ke backend REST API
  ├── /api/chat             -> Endpoint chatbot AI (OpenRouter streaming)
  └── /api-docs             -> Swagger UI + /api/openapi.json
        │
        ▼  (HTTPS)
Express.js REST API (0006_API_FanaPOS)
  ├── Routes & Middleware (Zod, JWT, RBAC Pemilik UMKM & Kasir)
  ├── Controller -> Service -> Repository
  └── PostgreSQL Cloud (Supabase - 7 tabel)
```

## Progress Mingguan

Riwayat pengerjaan dilakukan bertahap selama 4 minggu (total **64 commit**):

| Minggu | Periode | Yang Dikerjakan | Total Commit | Status |
|---|---|---|---|---|
| **Minggu 1** | `5 – 10 Des 2026` | Setup project Next.js 16, konfigurasi env, Jest & ESLint, buat `src/proxy.ts` untuk verifikasi JWT HMAC-SHA256 & rate limiter per IP. | 9 commit | Selesai |
| **Minggu 2** | `11 – 16 Des 2026` | Buat endpoint `/api/gateway/health` dan catch-all proxy `/api/pos/[...path]`, unit test gateway, draf ERD/Use Case, helper fetch auto-refresh token, halaman Login/Register, Dashboard, Katalog Produk, dan Kasir multi-item. | 11 commit | Selesai |
| **Minggu 3** | `18 – 23 Des 2026` | Integrasi Chatbot AI OpenRouter (streaming SSE), halaman Swagger UI `/api-docs`, modul Keuangan & Laporan Penjualan, panduan deploy Vercel + Supabase, update Postman Collection & test route API, serta screenshot awal. | 17 commit | Selesai |
| **Minggu 4** | `24 – 28 Des 2026` | Testing lewat Postman Desktop Runner (`24/24` pass), deploy web & backend ke Vercel + Supabase, rapikan ERD & Use Case sesuai SRS, tambah export CSV & struk kasir, ganti logo FanaPOS + tema warna cerah, audit bug (timezone laporan, validasi `/api/chat`, mutex refresh token, CRUDS lengkap, OpenAPI 18 path), dan tambah link Google Docs. | 27 commit | Selesai |

## Ringkasan Endpoint API

Semua endpoint di bawah diakses lewat domain web (`https://0006-fana-pos-pws.vercel.app`) dan melewati `src/proxy.ts`. Detail skema request/response ada di `/api-docs`.

| Modul | Method & Endpoint | Hak Akses | Kegunaan |
|---|---|---|---|
| **Health** | `GET /api/gateway/health` | Publik | Cek gateway dan koneksi database PostgreSQL |
| **Auth** | `POST /api/pos/auth/register`, `login`, `refresh`, `logout`, `GET /me` | Publik / Login | Daftar akun, login JWT, rotasi & hapus refresh token |
| **Kategori** | `GET`, `POST /api/pos/kategori`, `GET`, `PUT`, `DELETE /api/pos/kategori/:id` | Lihat: Semua · Ubah: Pemilik | Kelola kategori produk |
| **Produk & Stok** | `GET`, `POST /api/pos/produk`, `GET`, `PUT`, `DELETE /api/pos/produk/:id`, `PATCH /:id/stok` | Lihat: Semua · Ubah: Pemilik | Kelola produk dan stok masuk/keluar |
| **Transaksi** | `GET`, `POST /api/pos/transaksi`, `GET`, `PUT`, `DELETE /api/pos/transaksi/:id` | Buat/Lihat: Semua · Batal/Hapus: Pemilik | Proses transaksi kasir & batal transaksi (stok balik otomatis) |
| **Keuangan** | `GET`, `POST /api/pos/keuangan`, `GET`, `PUT`, `DELETE /api/pos/keuangan/:id` | Khusus Pemilik UMKM (`403` jika Kasir) | Catat pemasukan & pengeluaran usaha |
| **Laporan** | `GET /api/pos/laporan/dashboard`, `/api/pos/laporan/penjualan` | Khusus Pemilik UMKM (`403` jika Kasir) | Ringkasan omzet, grafik harian, & produk terlaris |
| **Chatbot AI** | `POST /api/chat` | Login | Tanya jawab seputar stok dan penjualan lewat OpenRouter |

## Hasil Testing Postman

Pengujian API dijalankan menggunakan **Postman Desktop Collection Runner** memakai file [FanaPOS_UCP2.postman_collection.json](docs/FanaPOS_UCP2.postman_collection.json) dengan hasil **17 request / 24 test assertion lulus semua (`0` failed)**:

![Hasil Collection Runner Postman Desktop - Bagian 1](screenshots/postman-desktop-runner.png)

![Hasil Collection Runner Postman Desktop - Bagian 2](screenshots/postman-desktop-runner-2.png)

## Fitur Aplikasi Web & Screenshot

### 1. Login & Register (`Pemilik UMKM` / `Kasir`)
Halaman autentikasi dengan pilihan register role Pemilik UMKM atau Kasir (bisa ditautkan ke email owner), plus tombol demo cepat untuk testing.

![Halaman Login FanaPOS](screenshots/web-login.png)

### 2. Dashboard Pemilik UMKM
Menampilkan status koneksi PostgreSQL Supabase, URL upstream backend, sisa kuota rate limit, ringkasan penjualan hari ini, laba bulan ini, dan daftar barang yang stoknya menipis.

![Dashboard Pemilik UMKM](screenshots/web-dashboard.png)

### 3. Pembatasan Akses Role Kasir (`RBAC 403`)
Akun dengan role `Kasir` hanya bisa membuka transaksi kasir dan melihat produk; ketika membuka menu Keuangan atau Laporan akan ditolak dengan status `403 Forbidden`.

![RBAC Kasir 403 Forbidden](screenshots/web-rbac-403.png)

### 4. Kelola Kategori, Produk & Export CSV
Terdapat ringkasan jumlah SKU, total stok, nilai inventaris, form tambah/edit/hapus kategori dan produk, tombol ubah stok cepat (`+5`, `+1`, `-1`), filter stok menipis, serta export CSV.

![Manajemen Produk dan Stok](screenshots/web-produk.png)

### 5. Halaman Kasir & Struk Digital
Kasir tinggal klik kartu produk untuk masuk ke keranjang, pilih metode bayar (`Tunai`, `QRIS`, `Transfer`) atau nominal cepat, lalu sistem menghitung kembalian dan memunculkan struk yang bisa disalin atau dicetak.

![Kasir Multi-Item FanaPOS](screenshots/web-kasir.png)

### 6. Catatan Keuangan
Berisi ringkasan saldo bersih, total pemasukan, pengeluaran, form tambah/edit/hapus catatan kas, preset keterangan, pencarian, filter jenis, dan export CSV.

![Catatan Keuangan FanaPOS](screenshots/web-keuangan.png)

### 7. Laporan Penjualan
Menampilkan total omzet, rata-rata transaksi, laba bersih, filter tanggal (`Hari Ini`, `7 Hari`, `Bulan Ini`, `Semua`), grafik penjualan harian, produk terlaris, dan metode pembayaran.

![Laporan Penjualan FanaPOS](screenshots/web-laporan.png)

### 8. Chatbot AI (Pojok Kanan Bawah)
Tombol chatbot AI ditaruh di pojok kanan bawah supaya bisa dibuka dari halaman mana saja, lengkap dengan contoh pertanyaan sesuai tab yang sedang dibuka.

![Chatbot AI OpenRouter Streaming](screenshots/web-chatbot.png)

### 9. Dokumentasi API (`/api-docs`)
Swagger UI OpenAPI 3.0.3 dengan 18 endpoint dan tombol `Authorize` untuk memasukkan Bearer token saat mencoba API langsung di browser.

![Swagger UI FanaPOS](screenshots/swagger-ui.png)

### 10. ERD & Use Case Diagram
Diagram relasi 7 tabel database dan use case Pemilik UMKM vs Kasir dapat dilihat lengkap di [docs/ERD_dan_UseCase.md](docs/ERD_dan_UseCase.md):

![ERD FanaPOS PostgreSQL](docs/diagrams/erd-fanapos-srs.png)

![Use Case Diagram FanaPOS](docs/diagrams/usecase-fanapos-srs.png)

## Cara Menjalankan di Lokal

1. Salin `.env.example` ke `.env.local` lalu isi URL backend, JWT secret, dan OpenRouter API key.
2. Pastikan repo backend `0006_API_FanaPOS` sudah jalan di port `3001` (`npm run db:migrate`, `npm run db:seed`, `npm run dev`).
3. Jalankan web Next.js di port `3000`:
   ```bash
   npm install
   npm run dev
   ```
4. Buka `http://localhost:3000` atau Swagger UI di `http://localhost:3000/api-docs`.
5. Jalankan unit test:
   ```bash
   npm run test:coverage
   ```

Panduan deployment ke Vercel & Supabase ada di [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md).
