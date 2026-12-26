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

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const res = await apiFetch<Kategori>(
      '/api/pos/kategori',
      {
        method: 'POST',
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
        text: `${res.status} - ${res.body.message || 'Gagal menambah kategori'}`,
      });
      return;
    }

    setNewKatNama('');
    setNewKatDesc('');
    setFeedback({ type: 'ok', text: 'Kategori baru berhasil ditambahkan' });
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

  const totalUnits = products.reduce((sum, p) => sum + Number(p.stok), 0);
  const totalInventoryValue = products.reduce(
    (sum, p) => sum + Number(p.harga) * Number(p.stok),
    0
  );
  const lowStockCount = products.filter((p) => p.stok <= 5).length;

  return (
    <div className="space-y-6">
      {/* Inventory Summary Pills */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Total SKU
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{products.length}</p>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white to-amber-50/50 p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700/80">
            Total Unit Stok
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{totalUnits}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/50 p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700/80">
            Nilai Inventaris
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatRupiah(totalInventoryValue)}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-white to-rose-50/50 p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-700/80">
            Perlu Restock
          </p>
          <p className="mt-1.5 text-2xl font-bold text-rose-600">{lowStockCount}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-medium shadow-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">Tambah Kategori</h3>
          <p className="mt-0.5 text-xs text-slate-500">RBAC: Pemilik UMKM</p>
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
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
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
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Simpan Kategori
            </button>
          </form>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-2">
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
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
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
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Kategori</label>
              <select
                value={idKategori}
                onChange={(e) => setIdKategori(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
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
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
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
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-slate-600">Satuan</label>
                <input
                  type="text"
                  required
                  value={satuan}
                  onChange={(e) => setSatuan(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-600"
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
                        ? 'bg-slate-900 text-white'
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
                className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
              >
                {editingId !== null ? 'Perbarui Produk' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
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
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={() => void loadCatalog(search, filterKategori, onlyLowStock)}
              className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Cari
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={products.length === 0}
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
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
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id_produk} className="transition hover:bg-slate-50/80">
                  <td className="py-3 pr-3">
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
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
                          ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70'
                          : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                      }`}
                    >
                      {p.stok} {p.satuan}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => void adjustStock(p.id_produk, 5)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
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
                        onClick={() => void adjustStock(p.id_produk, -1)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditProduct(p)}
                        className="rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteProduct(p.id_produk)}
                        className="rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
