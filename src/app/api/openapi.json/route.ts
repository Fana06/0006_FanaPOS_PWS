import { NextResponse } from 'next/server';

const errRef = { $ref: '#/components/schemas/ErrorResponse' };

const gatewayOpenApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FanaPOS Web Service Gateway & AI API (0006_FanaPOS_PWS)',
    version: '1.0.0',
    description:
      'Dokumentasi OpenAPI lengkap untuk seluruh endpoint FanaPOS melalui Next.js Proxy Gateway (JWT validation + Rate Limiting), seluruh modul CRUDS, serta Chatbot AI OpenRouter.ai.',
  },
  servers: [{ url: '/', description: 'Current Gateway Origin (Local / Vercel)' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Gunakan access_token dari POST /api/pos/auth/login',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validasi atau autentikasi gagal' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['nama_lengkap', 'nama_usaha', 'email', 'password'],
        properties: {
          nama_lengkap: { type: 'string', example: 'Aquilla Faza' },
          nama_usaha: { type: 'string', example: 'Warung FanaPOS' },
          email: { type: 'string', format: 'email', example: 'owner_new@fanapos.local' },
          password: { type: 'string', minLength: 6, example: 'password123' },
          role: { type: 'string', enum: ['Pemilik UMKM', 'Kasir'], default: 'Pemilik UMKM' },
          owner_email: { type: 'string', format: 'email', example: 'owner@fanapos.local' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'owner@fanapos.local' },
          password: { type: 'string', example: 'password123' },
        },
      },
      RefreshRequest: {
        type: 'object',
        required: ['refresh_token'],
        properties: {
          refresh_token: { type: 'string' },
        },
      },
      KategoriRequest: {
        type: 'object',
        required: ['nama_kategori'],
        properties: {
          nama_kategori: { type: 'string', example: 'Snack' },
          deskripsi: { type: 'string', example: 'Aneka makanan ringan' },
        },
      },
      ProdukRequest: {
        type: 'object',
        required: ['id_kategori', 'kode_produk', 'nama_produk', 'harga', 'stok'],
        properties: {
          id_kategori: { type: 'integer', example: 1 },
          kode_produk: { type: 'string', example: 'MNM-010' },
          nama_produk: { type: 'string', example: 'Teh Tarik' },
          harga: { type: 'number', example: 12000 },
          stok: { type: 'integer', example: 15 },
          satuan: { type: 'string', example: 'cup' },
        },
      },
      UpdateStokRequest: {
        type: 'object',
        properties: {
          stok: { type: 'integer', example: 30 },
          perubahan: { type: 'integer', example: 5 },
        },
      },
      TransaksiRequest: {
        type: 'object',
        required: ['metode_bayar', 'items'],
        properties: {
          metode_bayar: { type: 'string', enum: ['Tunai', 'QRIS', 'Transfer'], example: 'QRIS' },
          jumlah_bayar: { type: 'number', example: 50000 },
          items: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id_produk', 'jumlah'],
              properties: {
                id_produk: { type: 'integer', example: 1 },
                jumlah: { type: 'integer', example: 2 },
              },
            },
          },
        },
      },
      UpdateTransaksiRequest: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['selesai', 'dibatalkan'], example: 'dibatalkan' },
          metode_bayar: { type: 'string', enum: ['Tunai', 'QRIS', 'Transfer'] },
        },
      },
      KeuanganRequest: {
        type: 'object',
        required: ['jenis', 'jumlah', 'keterangan'],
        properties: {
          jenis: { type: 'string', enum: ['pemasukan', 'pengeluaran'], example: 'pengeluaran' },
          jumlah: { type: 'number', example: 25000 },
          keterangan: { type: 'string', example: 'Beli bahan baku' },
          tanggal: { type: 'string', format: 'date', example: '2026-12-28' },
        },
      },
      ChatRequest: {
        type: 'object',
        required: ['messages'],
        properties: {
          messages: {
            type: 'array',
            items: {
              type: 'object',
              required: ['role', 'content'],
              properties: {
                role: { type: 'string', enum: ['user', 'assistant'], example: 'user' },
                content: { type: 'string', example: 'Produk apa yang stoknya menipis?' },
              },
            },
          },
        },
      },
    },
  },
  paths: {
    '/api/gateway/health': {
      get: {
        tags: ['Gateway'],
        summary: 'Cek kesehatan Gateway dan koneksi upstream FanaPOS + PostgreSQL',
        responses: {
          200: { description: 'Gateway & Backend terhubung' },
          502: {
            description: 'Upstream backend tidak terjangkau',
            content: { 'application/json': { schema: errRef } },
          },
        },
      },
    },
    '/api/pos/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrasi akun Pemilik UMKM atau Kasir',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } },
        },
        responses: {
          201: { description: 'Registrasi berhasil' },
          400: { description: 'Validasi gagal', content: { 'application/json': { schema: errRef } } },
          409: { description: 'Email sudah terdaftar', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login dan terbitkan JWT Access + Refresh Token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
        },
        responses: {
          200: { description: 'Login berhasil' },
          401: { description: 'Email/password salah', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotasi Refresh Token untuk Access Token baru',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } } },
        },
        responses: {
          200: { description: 'Token diperbarui' },
          401: { description: 'Token tidak valid atau sudah dicabut', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke Refresh Token (Logout)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } } },
        },
        responses: { 200: { description: 'Logout berhasil' } },
      },
    },
    '/api/pos/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Profil pengguna terautentikasi',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Profil pengguna' },
          401: { description: 'Unauthorized', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/kategori': {
      get: {
        tags: ['Kategori'],
        summary: 'List & cari kategori produk (Pemilik UMKM & Kasir)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'search', in: 'query', schema: { type: 'string' } }],
        responses: { 200: { description: 'Daftar kategori' } },
      },
      post: {
        tags: ['Kategori'],
        summary: 'Tambah kategori baru (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/KategoriRequest' } } },
        },
        responses: {
          201: { description: 'Kategori dibuat' },
          403: { description: 'Forbidden (Kasir)', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/kategori/{id}': {
      get: {
        tags: ['Kategori'],
        summary: 'Detail kategori berdasarkan ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail kategori' }, 404: { description: 'Tidak ditemukan' } },
      },
      put: {
        tags: ['Kategori'],
        summary: 'Ubah kategori (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/KategoriRequest' } } },
        },
        responses: { 200: { description: 'Kategori diperbarui' }, 403: { description: 'Forbidden (Kasir)' } },
      },
      delete: {
        tags: ['Kategori'],
        summary: 'Hapus kategori (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Kategori dihapus' }, 409: { description: 'Masih dipakai produk' } },
      },
    },
    '/api/pos/produk': {
      get: {
        tags: ['Produk'],
        summary: 'List produk dengan filter search/kategori/stok rendah',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'id_kategori', in: 'query', schema: { type: 'integer' } },
          { name: 'stok_rendah', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: { 200: { description: 'Daftar produk' } },
      },
      post: {
        tags: ['Produk'],
        summary: 'Tambah produk baru (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProdukRequest' } } },
        },
        responses: {
          201: { description: 'Produk dibuat' },
          403: { description: 'Forbidden (Kasir)', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/produk/{id}': {
      get: {
        tags: ['Produk'],
        summary: 'Detail produk berdasarkan ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail produk' }, 404: { description: 'Tidak ditemukan' } },
      },
      put: {
        tags: ['Produk'],
        summary: 'Ubah data produk (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProdukRequest' } } },
        },
        responses: { 200: { description: 'Produk diperbarui' }, 403: { description: 'Forbidden (Kasir)' } },
      },
      delete: {
        tags: ['Produk'],
        summary: 'Hapus produk (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Produk dihapus' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/pos/produk/{id}/stok': {
      patch: {
        tags: ['Produk'],
        summary: 'Penyesuaian stok produk (+/-) (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateStokRequest' } } },
        },
        responses: { 200: { description: 'Stok diperbarui' }, 400: { description: 'Stok tidak valid' } },
      },
    },
    '/api/pos/transaksi': {
      get: {
        tags: ['Transaksi'],
        summary: 'Riwayat & pencarian transaksi kasir',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['selesai', 'dibatalkan'] } },
        ],
        responses: { 200: { description: 'Daftar transaksi' } },
      },
      post: {
        tags: ['Transaksi'],
        summary: 'Buat transaksi kasir atomik (Pemilik UMKM & Kasir)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/TransaksiRequest' } } },
        },
        responses: {
          201: { description: 'Transaksi sukses & stok berkurang' },
          400: { description: 'Stok/bayar kurang', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/transaksi/{id}': {
      get: {
        tags: ['Transaksi'],
        summary: 'Detail transaksi & item nota',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail transaksi' } },
      },
      put: {
        tags: ['Transaksi'],
        summary: 'Batalkan atau ubah status transaksi (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateTransaksiRequest' } } },
        },
        responses: { 200: { description: 'Transaksi diperbarui' }, 403: { description: 'Forbidden (Kasir)' } },
      },
      delete: {
        tags: ['Transaksi'],
        summary: 'Hapus transaksi & pulihkan stok (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Transaksi dihapus' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/pos/keuangan': {
      get: {
        tags: ['Keuangan'],
        summary: 'Daftar, filter & ringkasan arus kas (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'jenis', in: 'query', schema: { type: 'string', enum: ['pemasukan', 'pengeluaran'] } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: { description: 'Catatan keuangan' },
          403: { description: 'Forbidden (Kasir)', content: { 'application/json': { schema: errRef } } },
        },
      },
      post: {
        tags: ['Keuangan'],
        summary: 'Catat pemasukan atau pengeluaran manual (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/KeuanganRequest' } } },
        },
        responses: { 201: { description: 'Catatan tersimpan' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/pos/keuangan/{id}': {
      get: {
        tags: ['Keuangan'],
        summary: 'Detail catatan keuangan (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail catatan' }, 403: { description: 'Forbidden (Kasir)' } },
      },
      put: {
        tags: ['Keuangan'],
        summary: 'Ubah catatan keuangan (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/KeuanganRequest' } } },
        },
        responses: { 200: { description: 'Catatan diperbarui' }, 403: { description: 'Forbidden (Kasir)' } },
      },
      delete: {
        tags: ['Keuangan'],
        summary: 'Hapus catatan keuangan (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Catatan dihapus' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/pos/laporan/dashboard': {
      get: {
        tags: ['Laporan'],
        summary: 'Ringkasan dashboard UMKM (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Ringkasan dashboard' },
          403: { description: 'Forbidden (Kasir)', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/pos/laporan/penjualan': {
      get: {
        tags: ['Laporan'],
        summary: 'Laporan penjualan, grafik harian, & produk terlaris (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'start_date', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'end_date', in: 'query', schema: { type: 'string', format: 'date' } },
        ],
        responses: {
          200: { description: 'Laporan penjualan' },
          403: { description: 'Forbidden (Kasir)', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
    '/api/chat': {
      post: {
        tags: ['Chatbot AI'],
        summary: 'Chatbot AI Asisten UMKM (OpenRouter.ai SSE Streaming)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ChatRequest' } } },
        },
        responses: {
          200: { description: 'SSE Stream response' },
          400: { description: 'Payload tidak valid', content: { 'application/json': { schema: errRef } } },
          401: { description: 'Unauthorized', content: { 'application/json': { schema: errRef } } },
          429: { description: 'Rate limit exceeded', content: { 'application/json': { schema: errRef } } },
        },
      },
    },
  },
};

export function GET() {
  return NextResponse.json(gatewayOpenApiSpec, { status: 200 });
}
