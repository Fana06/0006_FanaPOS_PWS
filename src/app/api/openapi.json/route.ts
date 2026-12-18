import { NextResponse } from 'next/server';

const gatewayOpenApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FanaPOS Web Service Gateway & AI API (0006_FanaPOS_PWS)',
    version: '1.0.0',
    description:
      'Dokumentasi OpenAPI untuk seluruh endpoint FanaPOS melalui Next.js Proxy Gateway (JWT validation + Rate Limiting) serta Chatbot AI OpenRouter.ai.',
  },
  servers: [
    { url: '/', description: 'Current Gateway Origin (Local / Vercel)' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Gunakan access_token dari POST /api/pos/auth/login',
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
          502: { description: 'Upstream backend tidak terjangkau' },
        },
      },
    },
    '/api/pos/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrasi akun Pemilik UMKM atau Kasir',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nama_lengkap', 'nama_usaha', 'email', 'password'],
                properties: {
                  nama_lengkap: { type: 'string', example: 'Aquilla Faza' },
                  nama_usaha: { type: 'string', example: 'Warung FanaPOS' },
                  email: { type: 'string', example: 'owner_new@fanapos.local' },
                  password: { type: 'string', example: 'password123' },
                  role: { type: 'string', enum: ['Pemilik UMKM', 'Kasir'], default: 'Pemilik UMKM' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Registrasi berhasil' }, 400: { description: 'Validasi gagal' }, 409: { description: 'Email sudah terdaftar' } },
      },
    },
    '/api/pos/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login dan terbitkan JWT Access + Refresh Token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'owner@fanapos.local' },
                  password: { type: 'string', example: 'password123' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Login berhasil' }, 401: { description: 'Email/password salah' } },
      },
    },
    '/api/pos/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotasi Refresh Token untuk Access Token baru',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refresh_token'],
                properties: { refresh_token: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Token diperbarui' }, 401: { description: 'Token tidak valid' } },
      },
    },
    '/api/pos/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Profil pengguna terautentikasi',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Profil pengguna' }, 401: { description: 'Unauthorized' } },
      },
    },
    '/api/pos/kategori': {
      get: {
        tags: ['Kategori'],
        summary: 'List kategori produk',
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
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nama_kategori'],
                properties: {
                  nama_kategori: { type: 'string', example: 'Snack' },
                  deskripsi: { type: 'string', example: 'Aneka makanan ringan' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Kategori dibuat' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/pos/produk': {
      get: {
        tags: ['Produk'],
        summary: 'List produk dengan filter search/kategori/stok rendah',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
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
          content: {
            'application/json': {
              schema: {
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
            },
          },
        },
        responses: { 201: { description: 'Produk dibuat' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/pos/transaksi': {
      get: {
        tags: ['Transaksi'],
        summary: 'Riwayat transaksi kasir',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Daftar transaksi' } },
      },
      post: {
        tags: ['Transaksi'],
        summary: 'Buat transaksi kasir atomik (Pemilik UMKM & Kasir)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['metode_bayar', 'items'],
                properties: {
                  metode_bayar: { type: 'string', example: 'QRIS' },
                  jumlah_bayar: { type: 'number', example: 50000 },
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id_produk: { type: 'integer', example: 1 },
                        jumlah: { type: 'integer', example: 2 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Transaksi sukses & stok berkurang' }, 400: { description: 'Stok/bayar kurang' } },
      },
    },
    '/api/pos/keuangan': {
      get: {
        tags: ['Keuangan'],
        summary: 'Daftar & ringkasan arus kas (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Catatan keuangan' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/pos/laporan/dashboard': {
      get: {
        tags: ['Laporan'],
        summary: 'Ringkasan dashboard UMKM (Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Ringkasan dashboard' }, 403: { description: 'Forbidden (Kasir)' } },
      },
    },
    '/api/chat': {
      post: {
        tags: ['Chatbot AI'],
        summary: 'Chatbot AI Asisten UMKM (OpenRouter.ai SSE Streaming)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['messages'],
                properties: {
                  messages: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        role: { type: 'string', example: 'user' },
                        content: { type: 'string', example: 'Produk apa yang stoknya menipis?' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'SSE Stream response' }, 401: { description: 'Unauthorized' }, 429: { description: 'Rate limit exceeded' } },
      },
    },
  },
};

export function GET() {
  return NextResponse.json(gatewayOpenApiSpec, { status: 200 });
}
