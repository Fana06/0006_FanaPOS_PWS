# Entity Relationship Diagram (ERD) & Use Case Diagram — FanaPOS PWS

Dokumen ini disiapkan untuk dilampirkan ke Google Docs sesuai ketentuan komponen pengumpulan tugas akhir PWS (Slide 17).

## 1. Entity Relationship Diagram (ERD — 7 Entitas PostgreSQL)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "memiliki"
    users ||--o{ kategori : "mengelola"
    users ||--o{ produk : "memiliki"
    users ||--o{ transaksi : "mencatat"
    users ||--o{ catatan_keuangan : "mencatat"
    kategori ||--o{ produk : "mengelompokkan"
    transaksi ||--|{ detail_transaksi : "berisi"
    produk ||--o{ detail_transaksi : "terjual_di"
    transaksi ||--o| catatan_keuangan : "menghasilkan"

    users {
        serial id_user PK
        varchar nama_lengkap
        varchar nama_usaha
        varchar email UK
        varchar password_hash
        varchar role
        timestamp created_at
    }

    refresh_tokens {
        serial id_token PK
        int id_user FK
        varchar token_hash
        timestamp expires_at
        boolean revoked
    }

    kategori {
        serial id_kategori PK
        int id_user FK
        varchar nama_kategori
        text deskripsi
    }

    produk {
        serial id_produk PK
        int id_user FK
        int id_kategori FK
        varchar kode_produk
        varchar nama_produk
        numeric harga
        integer stok
        varchar satuan
        varchar gambar_path
    }

    transaksi {
        serial id_transaksi PK
        int id_user FK
        varchar kode_transaksi UK
        timestamp tanggal
        numeric total_harga
        varchar metode_bayar
        varchar status
    }

    detail_transaksi {
        serial id_detail PK
        int id_transaksi FK
        int id_produk FK
        integer jumlah
        numeric harga_satuan
        numeric subtotal
    }

    catatan_keuangan {
        serial id_catatan PK
        int id_user FK
        int id_transaksi FK
        varchar jenis
        numeric jumlah
        varchar keterangan
        date tanggal
    }
```

## 2. Use Case Diagram & Matriks Aktor (RBAC)

```mermaid
flowchart LR
    Owner(["Pemilik UMKM"])
    Kasir(["Kasir"])
    AI(["OpenRouter.ai"])

    UC1(("Register / Login / Refresh JWT"))
    UC2(("Lihat Katalog Produk & Kategori"))
    UC3(("Kelola Kategori, Produk, & Stok"))
    UC4(("Buat Transaksi Kasir Atomik"))
    UC5(("Kelola Catatan Keuangan"))
    UC6(("Lihat Dashboard & Laporan Penjualan"))
    UC7(("Konsultasi Chatbot AI UMKM"))

    Owner --> UC1
    Owner --> UC2
    Owner --> UC3
    Owner --> UC4
    Owner --> UC5
    Owner --> UC6
    Owner --> UC7

    Kasir --> UC1
    Kasir --> UC2
    Kasir --> UC4
    Kasir --> UC7

    UC7 -.-> AI
```

| Fitur / Use Case | Pemilik UMKM | Kasir | Keterangan |
|---|---|---|---|
| Register, Login, Refresh, Logout | Ya | Ya | JWT Access + Refresh Token rotation & revocation |
| Lihat Kategori & Produk | Ya | Ya | Mendukung search & filter stok rendah |
| Tambah/Ubah/Hapus Kategori & Produk | Ya | Tidak (`403`) | Dibatasi oleh `authorizeRoles('Pemilik UMKM')` |
| Buat Transaksi Kasir & Lihat Riwayat | Ya | Ya | Pemotongan stok & catat pemasukan atomik |
| Ubah Status / Hapus Transaksi | Ya | Tidak (`403`) | Mengembalikan stok bila dibatalkan/dihapus |
| Catatan Keuangan & Laporan Dashboard | Ya | Tidak (`403`) | Hanya pemilik usaha yang mengakses laporan laba |
| Chatbot AI Asisten UMKM | Ya | Ya | Streaming SSE OpenRouter.ai via Gateway |
