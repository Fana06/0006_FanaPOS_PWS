# FanaPOS Web Service, Gateway & AI Assistant (`0006_FanaPOS_PWS`)

Proyek akhir mata kuliah **Pengembangan Web Service (PWS)** yang mengintegrasikan **Web App + Next.js Proxy Gateway + Swagger UI (`/api-docs`) + Chatbot AI (OpenRouter.ai)** dengan backend RESTful API **FanaPOS** (`0006_API_FanaPOS`, Node.js + Express + PostgreSQL) yang telah dideploy ke **Vercel + Supabase PostgreSQL**.

## Tautan Pengumpulan (Slide 17)
- **GitHub Repository Web/Gateway (PWS)**: `https://github.com/Fana06/0006_FanaPOS_PWS`
- **GitHub Repository Backend API**: `https://github.com/Fana06/0006_API_FanaPOS`
- **Vercel Deployment URL (Web + Gateway + Chatbot AI)**: `https://0006-fana-pos-pws.vercel.app`
- **Vercel Deployment URL (Backend REST API)**: `https://0006-api-fana-pos.vercel.app`
- **Gateway Health Endpoint**: `https://0006-fana-pos-pws.vercel.app/api/gateway/health`
- **Swagger UI Documentation**: `https://0006-fana-pos-pws.vercel.app/api-docs` (OpenAPI JSON: `/api/openapi.json`) & `https://0006-api-fana-pos.vercel.app/api-docs`
- **ERD & Use Case Diagram (G-Docs)**: https://docs.google.com/document/d/1NLFtd1ywDM8LYOtWkAKnVRvhzuY3EUGX/edit?usp=sharing&ouid=100526897891399418510&rtpof=true&sd=true | Markdown: [docs/ERD_dan_UseCase.md](docs/ERD_dan_UseCase.md) | Dokumen `.docx`: [docs/FanaPOS_ERD_dan_UseCase.docx](docs/FanaPOS_ERD_dan_UseCase.docx)
- **Postman Collection**: [docs/FanaPOS_UCP2.postman_collection.json](docs/FanaPOS_UCP2.postman_collection.json)

## Arsitektur Sistem

```text
Browser / Swagger UI / Postman
        │
        ▼
Next.js App & Proxy Gateway (`0006_FanaPOS_PWS` on Vercel)
  ├── src/proxy.ts          -> Validasi Authorization JWT, Rate Limiting (429), Routing Headers
  ├── /api/pos/[...path]    -> Routing Proxy ke FanaPOS REST API
  ├── /api/chat             -> Chatbot AI Asisten UMKM (OpenRouter.ai SSE Streaming)
  └── /api-docs             -> Swagger UI + /api/openapi.json
        │
        ▼  (HTTPS)
FanaPOS REST API (`0006_API_FanaPOS` - Express.js on Vercel / Local)
  ├── Routes & Middlewares (Zod, JWT, RBAC Pemilik UMKM vs Kasir)
  ├── Controller -> Service -> Repository
  ├── /api-docs             -> Swagger UI Express
  └── PostgreSQL Cloud (Supabase - 7 tabel SRS + Seed)
```

## Progres & Waktu Pengerjaan Bertahap

| Waktu Pengerjaan | Tahap | Cakupan Pekerjaan | Jumlah Commit | Status |
|---|---|---|---|---|
| **25 Des 2026** (`21:21 – 21:57 WIB`) | Hari 1 — Pondasi & Gateway | Inisialisasi Next.js 16, Proxy Gateway (`src/proxy.ts`), verifikasi JWT, Rate Limiter, unit test Jest, & draf ERD/Use Case | 12 commit (`7cbac5a` – `cf5f5cb`) | Selesai |
| **26 Des 2026** (`23:11 WIB`) | Hari 2 — Modul POS, RBAC & Chatbot | Repository layer backend, RBAC (`Pemilik UMKM` vs `Kasir` + `owner_id`), UI Auth/Dashboard/Katalog/Kasir, Chatbot AI OpenRouter, Swagger UI `/api-docs`, & test route | 13 commit (`ef78ca7` – `8122c35`) | Selesai |
| **27 Des 2026** (`15:26 – 15:59 WIB`) | Hari 3 — Keuangan, Laporan & Postman | Tab Keuangan & Laporan Penjualan, konfigurasi cloud Supabase (`POSTGRES_URL`), pengujian **Postman Desktop Runner** (24/24 passed), & screenshot awal | 12 commit (`b8f9493` – `e0cb4f6`) | Selesai |
| **27–28 Des 2026** (`22:18 – 00:55 WIB`) | Hari 4 — Deploy Cloud, Redesign UI & Audit Final | Deploy live ke Vercel + Supabase, desain workspace sidebar, logo SVG FanaPOS & tema cerah Ocean Sky Blue–Coral (tanpa blok gelap), terminal Kasir visual + Struk Digital, CRUDS Kategori & Keuangan lengkap, perbaikan timezone filter tanggal & refresh mutex, kelengkapan OpenAPI `/api-docs`, Chatbot AI pojok kanan bawah (`reasoning: off`), serta ERD & Use Case sesuai SRS | 24 commit (`e5088eb` – terbaru) | Selesai & Live |

## Ringkasan Penggunaan API (`Next.js Proxy Gateway`)

Seluruh endpoint di bawah diakses melalui origin Web App (`https://0006-fana-pos-pws.vercel.app`) dan divalidasi oleh `src/proxy.ts` (`Bearer JWT` + `Rate Limit 60 req/menit`). Dokumentasi skema interaktif lengkap tersedia di `/api-docs` (`/api/openapi.json`).

| Modul | Method & Path | Akses RBAC | Fungsi |
|---|---|---|---|
| **Health** | `GET /api/gateway/health` | Publik | Cek status Gateway & PostgreSQL cloud |
| **Auth** | `POST /api/pos/auth/register`, `login`, `refresh`, `logout`, `GET /me` | Publik / Terautentikasi | Registrasi, login JWT, rotasi & revoke refresh token |
| **Kategori** | `GET`, `POST /api/pos/kategori`, `GET`, `PUT`, `DELETE /api/pos/kategori/:id` | Lihat: Semua · Mutasi: Pemilik UMKM | CRUDS kategori produk |
| **Produk & Stok** | `GET`, `POST /api/pos/produk`, `GET`, `PUT`, `DELETE /api/pos/produk/:id`, `PATCH /:id/stok` | Lihat: Semua · Mutasi: Pemilik UMKM | CRUDS produk & penyesuaian stok |
| **Transaksi** | `GET`, `POST /api/pos/transaksi`, `GET`, `PUT`, `DELETE /api/pos/transaksi/:id` | Buat/Lihat: Semua · Batal/Hapus: Pemilik UMKM | Checkout atomik, kurangi/pulihkan stok, riwayat |
| **Keuangan** | `GET`, `POST /api/pos/keuangan`, `GET`, `PUT`, `DELETE /api/pos/keuangan/:id` | Khusus Pemilik UMKM (`403` untuk Kasir) | CRUDS arus kas masuk & keluar |
| **Laporan** | `GET /api/pos/laporan/dashboard`, `/api/pos/laporan/penjualan` | Khusus Pemilik UMKM (`403` untuk Kasir) | KPI, grafik harian, & produk terlaris |
| **Chatbot AI** | `POST /api/chat` | Terautentikasi | Asisten AI OpenRouter SSE streaming + konteks toko live |

## Hasil Pengujian API dengan Aplikasi Postman Desktop

Seluruh **17 request** dan **24 assertion** pada [FanaPOS_UCP2.postman_collection.json](docs/FanaPOS_UCP2.postman_collection.json) telah dijalankan langsung melalui **Postman Desktop Collection Runner** (`Passed 24`, `Failed 0`, `Errors 0`):

![Hasil Collection Runner Postman Desktop (Bagian 1 - Health, Auth, & RBAC)](screenshots/postman-desktop-runner.png)

![Hasil Collection Runner Postman Desktop (Bagian 2 - Transaksi, Keuangan, Laporan, & Chatbot AI)](screenshots/postman-desktop-runner-2.png)

## Fitur Aplikasi Web & Screenshot Live (Vercel)

Seluruh tampilan web menggunakan **logo SVG FanaPOS** ([`FanaLogo.tsx`](src/components/FanaLogo.tsx) & [`icon.svg`](src/app/icon.svg)) dan palet cerah **Ocean Sky Blue (`#0EA5E9`) & Coral (`#FF6B6B`)** di atas permukaan putih bersih (`#F4F8FB` / `#FFFFFF`).

### 1. Autentikasi & Demo RBAC (`Login / Register`)
Tampilan split-column untuk registrasi `Pemilik UMKM` maupun `Kasir` (dengan linking `owner_email`), login JWT Access + Refresh Token, serta tombol akun demo cepat.

![Halaman Login FanaPOS](screenshots/web-login.png)

### 2. Dashboard Pemilik UMKM & Gateway Health
Navigasi sidebar workspace di desktop, banner sambutan dengan tombol aksi cepat, status koneksi PostgreSQL Supabase, URL upstream, sisa kuota *Rate Limiting*, serta KPI Bento harian/bulanan dan indikator stok menipis.

![Dashboard Pemilik UMKM](screenshots/web-dashboard.png)

### 3. Kontrol Akses Berbasis Peran (`RBAC 403 Forbidden`)
Pengguna dengan peran `Kasir` tetap dapat melihat katalog produk dan memproses transaksi kasir, namun otomatis ditolak (`403 Forbidden`) saat mengakses data keuangan/laporan milik Pemilik UMKM.

![RBAC Kasir 403 Forbidden](screenshots/web-rbac-403.png)

### 4. Manajemen Kategori, Produk, Inventaris & Export CSV
Ringkasan Total SKU, Total Unit Stok, Nilai Inventaris, dan SKU Perlu Restock, dilengkapi CRUD kategori/produk, penyesuaian stok `+5`/`+1`/`-1`, pencarian/filter kategori, serta **Export CSV**.

![Manajemen Produk dan Stok](screenshots/web-produk.png)

### 5. Terminal Kasir Visual, Nominal Cepat & Struk Digital
Grid kartu produk klik-langsung dengan filter kategori & pencarian, keranjang multi-item, tombol nominal tunai cepat (`Uang Pas`, `Rp 20.000`, `Rp 50.000`, `Rp 100.000`), kalkulator kembalian otomatis, serta modal **Struk Digital** (salin teks / cetak struk).

![Kasir Multi-Item FanaPOS](screenshots/web-kasir.png)

### 6. Catatan Keuangan (Arus Kas) & Export CSV
Ringkasan Saldo Kas Bersih lengkap dengan bar rasio Pemasukan vs Pengeluaran, preset keterangan cepat, filter jenis transaksi, pencarian keterangan, dan **Export CSV**.

![Catatan Keuangan FanaPOS](screenshots/web-keuangan.png)

### 7. Laporan Penjualan, Grafik Harian & Produk Terlaris
Filter rentang tanggal cepat (`Hari Ini`, `7 Hari`, `Bulan Ini`, `Semua`), **Grafik Penjualan Harian**, leaderboard produk terlaris, persentase metode pembayaran, dan **Export CSV**.

![Laporan Penjualan FanaPOS](screenshots/web-laporan.png)

### 8. Chatbot AI Asisten UMKM (`OpenRouter.ai` SSE Streaming — Pojok Kanan Bawah)
Tombol floating **Chatbot AI** di pojok kanan bawah yang dapat dibuka dari tab mana saja, dilengkapi saran prompt kontekstual sesuai halaman aktif, konteks data stok/omzet PostgreSQL real-time, serta tombol **Salin jawaban**.

![Chatbot AI OpenRouter Streaming](screenshots/web-chatbot.png)

### 9. Dokumentasi API Interaktif (`Swagger UI /api-docs`)
Dokumentasi OpenAPI 3.0.3 interaktif dengan dukungan `BearerAuth` dan pengujian endpoint langsung dari browser.

![Swagger UI FanaPOS](screenshots/swagger-ui.png)

### 10. ERD & Use Case Diagram (Sesuai SRS)
Skema 7 tabel PostgreSQL dan pemetaan `REQ-1` s/d `REQ-13` pada [docs/ERD_dan_UseCase.md](docs/ERD_dan_UseCase.md):

![ERD FanaPOS PostgreSQL](docs/diagrams/erd-fanapos-srs.png)

![Use Case Diagram FanaPOS](docs/diagrams/usecase-fanapos-srs.png)

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` dan lengkapi nilainya:
   ```bash
   cp .env.example .env.local
   ```
2. Jalankan backend `0006_API_FanaPOS` di port `3001`:
   ```bash
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
3. Jalankan web & gateway `0006_FanaPOS_PWS` di port `3000`:
   ```bash
   npm install
   npm run dev
   ```
4. Akses aplikasi di [http://localhost:3000](http://localhost:3000) dan Swagger UI di [http://localhost:3000/api-docs](http://localhost:3000/api-docs).
5. Jalankan unit & gateway tests:
   ```bash
   npm run test:coverage
   ```

Panduan deployment lengkap ke **Vercel + Supabase** tersedia di [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md).
