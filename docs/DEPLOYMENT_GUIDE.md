# Panduan Deployment Vercel + Supabase (`0006_FanaPOS_PWS` + `0006_API_FanaPOS`)

Proyek PWS ini sepenuhnya berjalan di atas **Vercel + Supabase PostgreSQL** (tanpa koneksi ke server pribadi/VPS mana pun).

## 1. Menjalankan Secara Lokal

1. **Jalankan Backend (`0006_API_FanaPOS`)** di port `3001`:
   ```bash
   cd "C:\Users\HP VICTUS\Documents\KULI AH\Semester5\E1_JUMAT_Pengembangan Aplikasi Mobile\ProjectAkhir\FanaPOS\0006_API_FanaPOS"
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
2. **Jalankan Web + Gateway + Chatbot (`0006_FanaPOS_PWS`)** di port `3000`:
   ```bash
   cd "C:\Users\HP VICTUS\Documents\KULI AH\Semester5\A1_SENIN_Pengembangan Web Service\ProjectAkhir"
   npm run dev
   ```
3. Akses:
   - Web App: [http://localhost:3000](http://localhost:3000)
   - Swagger UI Gateway: [http://localhost:3000/api-docs](http://localhost:3000/api-docs)
   - Swagger UI Backend: [http://localhost:3001/api-docs](http://localhost:3001/api-docs)

## 2. Deployment Cloud ke Vercel + Supabase

### A. Database Cloud (Supabase PostgreSQL)
1. Buat project baru di [Supabase](https://supabase.com/) (atau melalui Vercel Storage/Marketplace → Supabase).
2. Salin connection string **Transaction Pooler** (`POSTGRES_URL` / `DATABASE_URL`) dari **Supabase → Connect**.
3. Jalankan migrasi & seed sekali ke Supabase:
   ```bash
   DATABASE_URL="postgresql://..." DB_SSL=true npm run db:migrate
   DATABASE_URL="postgresql://..." DB_SSL=true npm run db:seed
   ```

### B. Deploy Backend API (`0006_API_FanaPOS`) ke Vercel
1. Di Vercel Dashboard → **Add New → Project** → import repo `Fana06/0006_API_FanaPOS`.
2. Isi Environment Variables:
   - `POSTGRES_URL` = *(connection string Supabase Transaction Pooler)*
   - `DB_SSL` = `true`
   - `JWT_ACCESS_SECRET` = *(minimal 32 karakter acak)*
   - `JWT_REFRESH_SECRET` = *(minimal 32 karakter acak berbeda)*
   - `JWT_ACCESS_EXPIRES_IN` = `15m`
   - `JWT_REFRESH_EXPIRES_IN` = `7d`
   - `CORS_ORIGIN` = `*`
3. Deploy dan verifikasi `https://<domain-api>.vercel.app/api/health` dan `https://<domain-api>.vercel.app/api-docs`.

### C. Deploy Web + Gateway + Chatbot (`0006_FanaPOS_PWS`) ke Vercel
1. Di Vercel Dashboard → **Add New → Project** → import repo `Fana06/0006_FanaPOS_PWS`.
2. Isi Environment Variables:
   - `FANAPOS_API_BASE_URL` = `https://<domain-api>.vercel.app/api`
   - `JWT_ACCESS_SECRET` = *(harus sama persis dengan `JWT_ACCESS_SECRET` backend)*
   - `RATE_LIMIT_WINDOW_MS` = `60000`
   - `RATE_LIMIT_MAX_REQUESTS` = `60`
   - `OPENROUTER_API_KEY` = *(API key OpenRouter.ai)*
   - `OPENROUTER_MODEL` = `nvidia/nemotron-3.5-super-vl:free`
3. Deploy dan uji end-to-end di `https://<domain-web>.vercel.app` serta `/api-docs`.

## 3. Endpoint Production Aktif (Vercel + Supabase)

- **Web App + Gateway + AI Chatbot**: `https://0006-fana-pos-pws.vercel.app`
- **Gateway Health Check**: `https://0006-fana-pos-pws.vercel.app/api/gateway/health`
- **Swagger UI Gateway**: `https://0006-fana-pos-pws.vercel.app/api-docs`
- **Backend REST API**: `https://0006-api-fana-pos.vercel.app`
- **Backend Health Check**: `https://0006-api-fana-pos.vercel.app/api/health`
- **Swagger UI Backend**: `https://0006-api-fana-pos.vercel.app/api-docs`
- **Cloud Database**: Supabase PostgreSQL (`ap-southeast-1` Transaction Pooler, terhubung terverifikasi)
