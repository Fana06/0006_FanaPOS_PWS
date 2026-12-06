# FanaPOS Web Service & AI Assistant (`0006_UCP2PWS`)

Proyek UCP 2 mata kuliah **Pengembangan Web Service (PWS)** yang mengintegrasikan aplikasi web **FanaPOS**, **API Gateway / Next.js Proxy** (validasi Authorization, rate limiting, routing proxy), dan **Chatbot AI (OpenRouter.ai)** dengan backend RESTful API **FanaPOS** (`0006_API_FanaPOS`) yang berjalan di atas **PostgreSQL**, **VPS**, dan **Tailscale**.

## Arsitektur Sistem

```text
Browser (Web Dashboard + Chatbot AI)
        │
        ▼
Next.js App & Proxy Gateway (Vercel)
  ├── src/proxy.ts       -> Validasi Authorization, Rate Limiting (429), Routing Proxy
  └── /api/chat          -> Integrasi Chatbot AI (OpenRouter.ai SSE Streaming)
        │
        ▼  (HTTPS via Tailscale / Reverse Proxy)
FanaPOS REST API (`0006_API_FanaPOS` on VPS - Docker/PM2)
  ├── Routes & Middlewares (Zod, JWT, RBAC)
  ├── Controller -> Service -> Repository
  └── PostgreSQL Database (7 tabel SRS)
```

## Pemetaan Kebutuhan UCP 2
- **CPMK 3 (40%)**: RESTful API, integrasi PostgreSQL, pemisahan *layered architecture* (`controller`, `service`, `repository`), validasi, global error handling, dan dokumentasi Postman.
- **CPMK 4 (30%)**: Hashing `bcryptjs`, JWT Access + Refresh Token rotation & revocation, RBAC, serta Gateway/Proxy dengan validasi `Authorization`, rate limiting, dan routing proxy.
- **CPMK 5 (30%)**: Unit test & integration test (Jest & Supertest), jaringan privat Tailscale, deployment VPS (process manager + reverse proxy) & Vercel end-to-end.

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` dan lengkapi nilainya:
   ```bash
   cp .env.example .env.local
   ```
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Jalankan mode pengembangan:
   ```bash
   npm run dev
   ```
4. Buka [http://localhost:3000](http://localhost:3000).
