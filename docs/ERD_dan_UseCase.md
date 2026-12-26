# Entity Relationship Diagram (ERD) & Use Case Diagram — FanaPOS PWS

Dokumen ini disusun sesuai dokumen **SRS_20240140006** (*Aplikasi Kasir Digital UMKM*) yang menjadi acuan backend REST API dan dilengkapi integrasi Web Service (`0006_FanaPOS_PWS`) untuk pengumpulan tugas akhir (Slide 17).

File siap-unggah untuk Google Docs juga tersedia di [FanaPOS_ERD_dan_UseCase_GDocs.docx](FanaPOS_ERD_dan_UseCase_GDocs.docx).

## 1. Entity Relationship Diagram (ERD — 7 Entitas PostgreSQL Cloud)

![Entity Relationship Diagram FanaPOS](diagrams/erd-fanapos-srs.png)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "memiliki"
    users ||--o{ kategori : "mengelola"
    users ||--o{ produk : "memiliki"
    users ||--o{ transaksi : "mencatat"
    users ||--o{ catatan_keuangan : "mencatat"
    users ||--o{ users : "owner_id"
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
        int owner_id FK
        timestamp created_at
    }

    refresh_tokens {
        serial id_token PK
        int id_user FK
        varchar token_hash
        timestamp expires_at
        boolean revoked
        timestamp created_at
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
        timestamp created_at
        timestamp updated_at
    }

    transaksi {
        serial id_transaksi PK
        int id_user FK
        varchar kode_transaksi UK
        timestamp tanggal
        numeric total_harga
        numeric jumlah_bayar
        numeric kembalian
        varchar metode_bayar
        varchar status
    }

    detail_transaksi {
        serial id_detail PK
        int id_transaksi FK
        int id_produk FK
        varchar nama_produk_snapshot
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

## 2. Use Case Diagram & Pemetaan Kebutuhan SRS (`REQ-1` s/d `REQ-13`)

![Use Case Diagram FanaPOS Web Service & AI](diagrams/usecase-fanapos-srs.png)

```mermaid
flowchart LR
    Owner(["Pemilik UMKM"])
    Kasir(["Kasir (RBAC)"])
    DB[("PostgreSQL Cloud")]
    AI(["OpenRouter.ai API"])

    UC1(("UC-1: Register, Login & Refresh JWT [REQ-1,2]"))
    UC2(("UC-2: Kelola Kategori CRUDS [REQ-5]"))
    UC3(("UC-3: Kelola Produk, Stok & CSV [REQ-4,12]"))
    UC4(("UC-4: Transaksi Kasir & Update Stok [REQ-6,7]"))
    UC5(("UC-5: Riwayat & Batal Transaksi [REQ-10]"))
    UC6(("UC-6: Catatan Keuangan CRUDS [REQ-8]"))
    UC7(("UC-7: Dashboard & Laporan [REQ-9]"))
    UC8(("UC-8: Konsultasi Chatbot AI [PWS]"))
    UC9(("UC-9: Gateway JWT, Rate Limit & Swagger [REQ-3,11,13]"))

    Owner --> UC1
    Owner --> UC2
    Owner --> UC3
    Owner --> UC4
    Owner --> UC5
    Owner --> UC6
    Owner --> UC7
    Owner --> UC8
    Owner --> UC9

    Kasir --> UC1
    Kasir --> UC4
    Kasir --> UC5
    Kasir --> UC8
    Kasir --> UC9

    UC1 --> DB
    UC3 --> DB
    UC4 --> DB
    UC6 --> DB
    UC7 --> DB
    UC8 --> AI
```

## 3. Matriks Aktor RBAC & Traceability SRS

| Use Case | Pemilik UMKM | Kasir | Referensi SRS & Endpoint |
|---|---|---|---|
| UC-1: Registrasi, Login & Refresh JWT | Ya | Ya | `REQ-1`, `REQ-2` (`/api/pos/auth/*`) |
| UC-2: Kelola Kategori Produk (CRUDS) | Penuh (CRUDS) | Lihat saja (`403` mutasi) | `REQ-5` (`/api/pos/kategori`) |
| UC-3: Kelola Produk, Stok & Export CSV | Penuh (CRUDS) | Lihat saja (`403` mutasi) | `REQ-4`, `REQ-12` (`/api/pos/produk`) |
| UC-4: Transaksi Kasir Multi-Item & Struk | Ya | Ya (stok & kas atomik) | `REQ-6`, `REQ-7` (`POST /api/pos/transaksi`) |
| UC-5: Riwayat, Cari & Batalkan Transaksi | Ya | Ya | `REQ-10` (`GET/PUT /api/pos/transaksi`) |
| UC-6: Catatan Keuangan & Export CSV | Penuh (CRUDS) | Ditolak (`403 Forbidden`) | `REQ-8` (`/api/pos/keuangan`) |
| UC-7: Dashboard & Laporan Penjualan | Ya | Ditolak (`403 Forbidden`) | `REQ-9` (`/api/pos/laporan/*`) |
| UC-8: Konsultasi Chatbot AI UMKM | Ya | Ya | Integrasi PWS (`POST /api/chat` OpenRouter) |
| UC-9: Proxy Gateway, Rate Limit & Swagger | Ya | Ya | `REQ-3`, `REQ-11`, `REQ-13` (`src/proxy.ts`, `/api-docs`) |
