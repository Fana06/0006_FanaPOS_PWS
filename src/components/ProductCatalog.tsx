'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';
import { downloadCsv } from '@/lib/client/export';

interface Kategori {
  id_kategori: number;
  nama_kategori: string;
  deskripsi?: string;
}

interface Produk {
  id_produk: number;
  id_kategori: number;
  nama_kategori: string;
  kode_produk: string;
  nama_produk: string;
  harga: number;
  stok: number;
  satuan: string;
}

interface ProductCatalogProps {
  session: AuthSession;
  onSessionUpdate: (next: AuthSession | null) => void;
}

const SATUAN_PRESETS = ['pcs', 'cup', 'porsi', 'botol', 'karung'];

export function ProductCatalog({ session, onSessionUpdate }: ProductCatalogProps) {
  const [products, setProducts] = useState<Produk[]>([]);
  const [categories, setCategories] = useState<Kategori[]>([]);
  const [search, setSearch] = useState('');
  const [filterKategori, setFilterKategori] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [newKatNama, setNewKatNama] = useState('');
  const [newKatDesc, setNewKatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<number | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [idKategori, setIdKategori] = useState('');
  const [harga, setHarga] = useState('10000');
  const [stok, setStok] = useState('10');
  const [satuan, setSatuan] = useState('pcs');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchCatalogSnapshot = useCallback(
    async (query = '', katFilter = '', lowStock = false) => {
      const params = new URLSearchParams();
      if (query.trim()) params.set('search', query.trim());
      if (katFilter) params.set('id_kategori', katFilter);
      if (lowStock) params.set('stok_rendah', 'true');
      const qs = params.toString() ? `?${params.toString()}` : '';

      const [catRes, prodRes] = await Promise.all([
        apiFetch<Kategori[]>('/api/pos/kategori', {}, session, onSessionUpdate),
        apiFetch<Produk[]>(`/api/pos/produk${qs}`, {}, session, onSessionUpdate),
      ]);
      return { catRes, prodRes };
    },
    [session, onSessionUpdate]
  );

  const applyCatalogSnapshot = useCallback(
    ({ catRes, prodRes }: Awaited<ReturnType<typeof fetchCatalogSnapshot>>) => {
      if (catRes.body.success && Array.isArray(catRes.body.data)) {
        setCategories(catRes.body.data);
        setIdKategori((prev) =>
          prev || catRes.body.data!.length === 0
            ? prev
            : String(catRes.body.data![0].id_kategori)
        );
      }
      if (prodRes.body.success && Array.isArray(prodRes.body.data)) {
        setProducts(prodRes.body.data);
      }
    },
    []
  );

  const loadCatalog = useCallback(
    async (query = search, katFilter = filterKategori, lowStock = onlyLowStock) => {
      const snapshot = await fetchCatalogSnapshot(query, katFilter, lowStock);
      applyCatalogSnapshot(snapshot);
    },
    [fetchCatalogSnapshot, applyCatalogSnapshot, search, filterKategori, onlyLowStock]
  );

  useEffect(() => {
    let active = true;
    void fetchCatalogSnapshot().then((snapshot) => {
      if (active) {
        applyCatalogSnapshot(snapshot);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchCatalogSnapshot, applyCatalogSnapshot]);

  function resetProductForm() {
    setEditingId(null);
    setKode('');
    setNama('');
    setHarga('10000');
    setStok('10');
    setSatuan('pcs');
  }

  function startEditProduct(p: Produk) {
    setEditingId(p.id_produk);
    setKode(p.kode_produk);
    setNama(p.nama_produk);
    setIdKategori(String(p.id_kategori));
    setHarga(String(p.harga));
    setStok(String(p.stok));
    setSatuan(p.satuan);
    setFeedback(null);
  }

  function handleExportCsv() {
    downloadCsv(
      'katalog-produk-fanapos.csv',
      ['Kode', 'Nama Produk', 'Kategori', 'Harga', 'Stok', 'Satuan'],
      products.map((p) => [
        p.kode_produk,
        p.nama_produk,
        p.nama_kategori,
        p.harga,
        p.stok,
        p.satuan,
      ])
    );
  }

  function resetCategoryForm() {
    setEditingCatId(null);
    setNewKatNama('');
    setNewKatDesc('');
  }

  function startEditCategory(cat: Kategori) {
    setEditingCatId(cat.id_kategori);
    setNewKatNama(cat.nama_kategori);
    setNewKatDesc(cat.deskripsi || '');
    setFeedback(null);
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const isEditingCat = editingCatId !== null;
    const url = isEditingCat ? `/api/pos/kategori/${editingCatId}` : '/api/pos/kategori';
    const method = isEditingCat ? 'PUT' : 'POST';

    const res = await apiFetch<Kategori>(
      url,
      {
        method,
        body: JSON.stringify({
          nama_kategori: newKatNama,
          deskripsi: newKatDesc || undefined,
        }),
      },
      session,
      onSessionUpdate
    );

    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal menyimpan kategori'}`,
      });
      return;
    }

    resetCategoryForm();
    setFeedback({
      type: 'ok',
      text: isEditingCat
        ? 'Perubahan kategori berhasil disimpan'
        : 'Kategori baru berhasil ditambahkan',
    });
    await loadCatalog();
  }

  async function handleDeleteCategory(id: number) {
    setFeedback(null);
    const res = await apiFetch(
      `/api/pos/kategori/${id}`,
      { method: 'DELETE' },
      session,
      onSessionUpdate
    );
    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal menghapus kategori'}`,
      });
      return;
    }
    if (editingCatId === id) resetCategoryForm();
    setFeedback({ type: 'ok', text: 'Kategori berhasil dihapus' });
    await loadCatalog();
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const isEditing = editingId !== null;
    const url = isEditing ? `/api/pos/produk/${editingId}` : '/api/pos/produk';
    const method = isEditing ? 'PUT' : 'POST';

    const res = await apiFetch<Produk>(
      url,
      {
        method,
        body: JSON.stringify({
          id_kategori: Number(idKategori),
          kode_produk: kode,
          nama_produk: nama,
          harga: Number(harga),
          stok: Number(stok),
          satuan,
        }),
      },
      session,
      onSessionUpdate
    );

    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal menyimpan produk'}`,
      });
      return;
    }

    resetProductForm();
    setFeedback({
      type: 'ok',
      text: isEditing
        ? 'Perubahan produk berhasil disimpan'
        : 'Produk berhasil ditambahkan ke PostgreSQL',
    });
    await loadCatalog();
  }

  async function adjustStock(id: number, delta: number) {
    setFeedback(null);
    const res = await apiFetch(
      `/api/pos/produk/${id}/stok`,
      {
        method: 'PATCH',
        body: JSON.stringify({ perubahan: delta }),
      },
      session,
      onSessionUpdate
    );
    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal mengubah stok'}`,
      });
      return;
    }
    await loadCatalog();
  }

  async function deleteProduct(id: number) {
    setFeedback(null);
    const res = await apiFetch(
      `/api/pos/produk/${id}`,
      { method: 'DELETE' },
      session,
      onSessionUpdate
    );
    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal menghapus produk'}`,
      });
      return;
    }
    setFeedback({ type: 'ok', text: 'Produk dihapus' });
    await loadCatalog();
  }

  const isOwner = session.user.role === 'Pemilik UMKM';
  const totalUnits = products.reduce((sum, p) => sum + Number(p.stok), 0);
  const totalInventoryValue = products.reduce(
    (sum, p) => sum + Number(p.harga) * Number(p.stok),
    0
  );
  const lowStockCount = products.filter((p) => p.stok <= 5).length;

  return (
    <div className="space-y-6">
      {/* Matte Inventory Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Total SKU
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{products.length}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-[#f0f9ff] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0369a1]">
            Total Unit Stok
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{totalUnits}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-[#EFF8FF] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0369a1]">
            Nilai Inventaris
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[#0284c7]">
            {formatRupiah(totalInventoryValue)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-[#fffbeb] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#b45309]">
            Perlu Restock
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[#dc2626]">{lowStockCount}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-sky-200 bg-[#EFF8FF] text-[#0369a1]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!isOwner && (
        <div className="rounded-2xl border border-amber-200 bg-[#fffbeb] px-4 py-3 text-xs font-medium text-amber-800">
          Mode Lihat &amp; Pencarian (Role <span className="font-bold">{session.user.role}</span>): Perubahan kategori, produk, dan stok hanya diizinkan untuk Pemilik UMKM (RBAC).
        </div>
      )}

      {isOwner && (
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {editingCatId !== null ? 'Edit Kategori' : 'Tambah Kategori'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">RBAC: Pemilik UMKM</p>
            </div>
            {editingCatId !== null && (
              <button
                type="button"
                onClick={resetCategoryForm}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                Batal
              </button>
            )}
          </div>
          <form onSubmit={handleAddCategory} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nama Kategori
              </label>
              <input
                type="text"
                required
                placeholder="Mis. Snack & Cemilan"
                value={newKatNama}
                onChange={(e) => setNewKatNama(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Deskripsi (Opsional)
              </label>
              <input
                type="text"
                placeholder="Deskripsi singkat"
                value={newKatDesc}
                onChange={(e) => setNewKatDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0EA5E9] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0284C7]"
            >
              {editingCatId !== null ? 'Perbarui Kategori' : 'Simpan Kategori'}
            </button>
          </form>

          {categories.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Kategori Terdaftar ({categories.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <span
                    key={cat.id_kategori}
                    className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-[#EFF8FF] px-2.5 py-1 text-[11px] font-semibold text-[#0369a1]"
                  >
                    <span>{cat.nama_kategori}</span>
                    <button
                      type="button"
                      onClick={() => startEditCategory(cat)}
                      title={`Edit ${cat.nama_kategori}`}
                      className="rounded px-1 text-[#0284c7] hover:bg-sky-200/60"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(cat.id_kategori)}
                      title={`Hapus ${cat.nama_kategori}`}
                      className="rounded px-1 text-rose-600 hover:bg-rose-100"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {editingId !== null ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">RBAC: Pemilik UMKM</p>
            </div>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetProductForm}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                Batal Edit
              </button>
            )}
          </div>
          <form onSubmit={handleSaveProduct} className="mt-4 grid gap-3 sm:grid-cols-6">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Kode</label>
              <input
                type="text"
                required
                placeholder="PRD-01"
                value={kode}
                onChange={(e) => setKode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Nama Produk
              </label>
              <input
                type="text"
                required
                placeholder="Nama produk"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Kategori</label>
              <select
                value={idKategori}
                onChange={(e) => setIdKategori(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
              >
                {categories.map((cat) => (
                  <option key={cat.id_kategori} value={cat.id_kategori}>
                    {cat.nama_kategori}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Harga (Rp)</label>
              <input
                type="number"
                min={0}
                required
                placeholder="10000"
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
              />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-slate-600">Stok</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={stok}
                  onChange={(e) => setStok(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-slate-600">Satuan</label>
                <input
                  type="text"
                  required
                  value={satuan}
                  onChange={(e) => setSatuan(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-[#0EA5E9]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-6">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-400">Satuan cepat:</span>
                {SATUAN_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSatuan(preset)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      satuan === preset
                        ? 'bg-[#0EA5E9] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={!idKategori}
                className="rounded-xl bg-[#FF6B6B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-200 transition hover:bg-[#FA5252] disabled:opacity-50"
              >
                {editingId !== null ? 'Perbarui Produk' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Daftar Produk</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {products.length} item
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterKategori}
              onChange={(e) => {
                const nextKat = e.target.value;
                setFilterKategori(nextKat);
                void loadCatalog(search, nextKat, onlyLowStock);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id_kategori} value={cat.id_kategori}>
                  {cat.nama_kategori}
                </option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={onlyLowStock}
                onChange={(e) => {
                  const nextLow = e.target.checked;
                  setOnlyLowStock(nextLow);
                  void loadCatalog(search, filterKategori, nextLow);
                }}
              />
              Stok Menipis
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau kode..."
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#0EA5E9]"
            />
            <button
              type="button"
              onClick={() => void loadCatalog(search, filterKategori, onlyLowStock)}
              className="rounded-xl bg-[#0EA5E9] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0284C7]"
            >
              Cari
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={products.length === 0}
              className="rounded-xl border border-sky-200 bg-[#EFF8FF] px-3 py-1.5 text-xs font-semibold text-[#0284c7] transition hover:bg-sky-100 disabled:opacity-50"
            >
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="py-2.5 pr-3">Kode</th>
                <th className="py-2.5 pr-3">Nama Produk</th>
                <th className="py-2.5 pr-3">Kategori</th>
                <th className="py-2.5 pr-3">Harga</th>
                <th className="py-2.5 pr-3">Stok</th>
                {isOwner && <th className="py-2.5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id_produk} className="transition hover:bg-slate-50">
                  <td className="py-3 pr-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {p.kode_produk}
                    </span>
                  </td>
                  <td className="py-3 pr-3 font-semibold text-slate-900">{p.nama_produk}</td>
                  <td className="py-3 pr-3 text-slate-600">{p.nama_kategori}</td>
                  <td className="py-3 pr-3 font-semibold text-slate-900">
                    {formatRupiah(p.harga)}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.stok <= 5
                          ? 'bg-red-50 text-red-700'
                          : 'bg-[#EFF8FF] text-[#0284c7]'
                      }`}
                    >
                      {p.stok} {p.satuan}
                    </span>
                  </td>
                  {isOwner && (
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void adjustStock(p.id_produk, 5)}
                          className="rounded-lg border border-sky-200 bg-[#EFF8FF] px-2 py-1 text-xs font-semibold text-[#0284c7] hover:bg-sky-100"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => void adjustStock(p.id_produk, 1)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          disabled={p.stok <= 0}
                          onClick={() => void adjustStock(p.id_produk, -1)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProduct(p.id_produk)}
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
