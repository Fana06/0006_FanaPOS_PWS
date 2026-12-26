'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';

interface Produk {
  id_produk: number;
  kode_produk: string;
  nama_produk: string;
  harga: number;
  stok: number;
  satuan: string;
}

interface CartItem {
  id_produk: number;
  nama_produk: string;
  harga: number;
  jumlah: number;
}

interface Transaksi {
  id_transaksi: number;
  kode_transaksi: string;
  tanggal: string;
  total_harga: number;
  metode_bayar: string;
  status: string;
  jumlah_item?: number;
}

interface PosCashierProps {
  session: AuthSession;
  onSessionUpdate: (next: AuthSession | null) => void;
}

export function PosCashier({ session, onSessionUpdate }: PosCashierProps) {
  const [products, setProducts] = useState<Produk[]>([]);
  const [history, setHistory] = useState<Transaksi[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [qty, setQty] = useState('1');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [metode, setMetode] = useState('Tunai');
  const [jumlahBayar, setJumlahBayar] = useState('');
  const [searchHistory, setSearchHistory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchPosSnapshot = useCallback(
    async (query = '', status = '') => {
      const params = new URLSearchParams();
      if (query.trim()) params.set('search', query.trim());
      if (status) params.set('status', status);
      const qs = params.toString() ? `?${params.toString()}` : '';

      const [prodRes, trxRes] = await Promise.all([
        apiFetch<Produk[]>('/api/pos/produk', {}, session, onSessionUpdate),
        apiFetch<Transaksi[]>(`/api/pos/transaksi${qs}`, {}, session, onSessionUpdate),
      ]);
      return { prodRes, trxRes };
    },
    [session, onSessionUpdate]
  );

  const applyPosSnapshot = useCallback(
    ({ prodRes, trxRes }: Awaited<ReturnType<typeof fetchPosSnapshot>>) => {
      if (prodRes.body.success && Array.isArray(prodRes.body.data)) {
        setProducts(prodRes.body.data);
        setSelectedProductId((prev) =>
          prev || prodRes.body.data!.length === 0
            ? prev
            : String(prodRes.body.data![0].id_produk)
        );
      }
      if (trxRes.body.success && Array.isArray(trxRes.body.data)) {
        setHistory(trxRes.body.data);
      }
    },
    []
  );

  const loadData = useCallback(
    async (query = searchHistory, status = statusFilter) => {
      const snapshot = await fetchPosSnapshot(query, status);
      applyPosSnapshot(snapshot);
    },
    [fetchPosSnapshot, applyPosSnapshot, searchHistory, statusFilter]
  );

  useEffect(() => {
    let active = true;
    void fetchPosSnapshot().then((snapshot) => {
      if (active) {
        applyPosSnapshot(snapshot);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchPosSnapshot, applyPosSnapshot]);

  function addToCart() {
    const product = products.find((p) => String(p.id_produk) === selectedProductId);
    const amount = Math.max(1, Number(qty) || 1);
    if (!product) return;

    setCart((prev) => {
      const existing = prev.find((item) => item.id_produk === product.id_produk);
      if (existing) {
        return prev.map((item) =>
          item.id_produk === product.id_produk
            ? { ...item, jumlah: item.jumlah + amount }
            : item
        );
      }
      return [
        ...prev,
        {
          id_produk: product.id_produk,
          nama_produk: product.nama_produk,
          harga: Number(product.harga),
          jumlah: amount,
        },
      ];
    });
  }

  function updateCartQty(idProduk: number, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id_produk === idProduk
            ? { ...item, jumlah: item.jumlah + delta }
            : item
        )
        .filter((item) => item.jumlah > 0)
    );
  }

  const activeProduct = products.find((p) => String(p.id_produk) === selectedProductId);
  const effectiveItems: CartItem[] =
    cart.length > 0
      ? cart
      : activeProduct
      ? [
          {
            id_produk: activeProduct.id_produk,
            nama_produk: activeProduct.nama_produk,
            harga: Number(activeProduct.harga),
            jumlah: Math.max(1, Number(qty) || 1),
          },
        ]
      : [];

  const totalBelanja = effectiveItems.reduce(
    (sum, item) => sum + item.harga * item.jumlah,
    0
  );

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (effectiveItems.length === 0) return;

    const payload: Record<string, unknown> = {
      metode_bayar: metode,
      items: effectiveItems.map((item) => ({
        id_produk: item.id_produk,
        jumlah: item.jumlah,
      })),
    };

    if (jumlahBayar.trim()) {
      payload.jumlah_bayar = Number(jumlahBayar);
    }

    const res = await apiFetch<{
      kode_transaksi: string;
      total_harga: number;
      kembalian?: number;
    }>(
      '/api/pos/transaksi',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      session,
      onSessionUpdate
    );

    if (!res.body.success || !res.body.data) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Transaksi gagal diproses'}`,
      });
      return;
    }

    const kembalianText =
      res.body.data.kembalian !== undefined
        ? ` | Kembalian: ${formatRupiah(res.body.data.kembalian)}`
        : '';

    setFeedback({
      type: 'ok',
      text: `Transaksi ${res.body.data.kode_transaksi} sukses (${formatRupiah(
        res.body.data.total_harga
      )}${kembalianText}). Stok otomatis berkurang.`,
    });
    setCart([]);
    setJumlahBayar('');
    await loadData();
  }

  async function handleCancelTransaction(id: number) {
    setFeedback(null);
    const res = await apiFetch(
      `/api/pos/transaksi/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify({ status: 'dibatalkan' }),
      },
      session,
      onSessionUpdate
    );

    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal membatalkan transaksi'}`,
      });
      return;
    }

    setFeedback({
      type: 'ok',
      text: 'Transaksi dibatalkan dan stok produk otomatis dipulihkan.',
    });
    await loadData();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Kasir Multi-Item (Transaksi Atomik)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Akses Pemilik UMKM &amp; Kasir. Stok &amp; pemasukan diperbarui otomatis.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            POS Aktif
          </span>
        </div>

        {feedback && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleCheckout} className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
            >
              {products.map((p) => (
                <option key={p.id_produk} value={p.id_produk}>
                  {p.nama_produk} — {formatRupiah(p.harga)} (Stok: {p.stok})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-20 rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={addToCart}
              disabled={!selectedProductId}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
            >
              + Keranjang
            </button>
          </div>

          {cart.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                Keranjang Belanja ({cart.length} item)
              </p>
              <ul className="space-y-2">
                {cart.map((item) => (
                  <li
                    key={item.id_produk}
                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-2xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{item.nama_produk}</p>
                      <p className="text-slate-500">{formatRupiah(item.harga)} / item</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id_produk, -1)}
                        className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-semibold hover:bg-slate-100"
                      >
                        -
                      </button>
                      <span className="w-5 text-center font-bold">{item.jumlah}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id_produk, 1)}
                        className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-semibold hover:bg-slate-100"
                      >
                        +
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-emerald-950 p-4 text-white">
            <p className="text-xs font-medium text-slate-300">Total Tagihan</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">
              {formatRupiah(totalBelanja)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Metode Bayar
              </label>
              <select
                value={metode}
                onChange={(e) => setMetode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
              >
                <option value="Tunai">Tunai</option>
                <option value="QRIS">QRIS</option>
                <option value="Transfer">Transfer</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nominal Bayar
              </label>
              <input
                type="number"
                min={0}
                value={jumlahBayar}
                onChange={(e) => setJumlahBayar(e.target.value)}
                placeholder={`Minimal ${totalBelanja}`}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={effectiveItems.length === 0}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50"
          >
            Proses Pembayaran ({formatRupiah(totalBelanja)})
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            Riwayat Transaksi ({history.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStatusFilter(next);
                void loadData(searchHistory, next);
              }}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
            >
              <option value="">Semua Status</option>
              <option value="selesai">Selesai</option>
              <option value="dibatalkan">Dibatalkan</option>
            </select>
            <input
              type="text"
              value={searchHistory}
              onChange={(e) => setSearchHistory(e.target.value)}
              placeholder="Cari kode/metode..."
              className="w-36 rounded-xl border border-slate-300 px-2.5 py-1 text-xs text-slate-800"
            />
            <button
              type="button"
              onClick={() => void loadData(searchHistory, statusFilter)}
              className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-semibold text-white"
            >
              Cari
            </button>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            Belum ada transaksi.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.slice(0, 10).map((trx) => (
              <li
                key={trx.id_transaksi}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{trx.kode_transaksi}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {trx.metode_bayar} &bull;{' '}
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        trx.status === 'dibatalkan'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {trx.status}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {formatRupiah(trx.total_harga)}
                  </span>
                  {trx.status === 'selesai' && (
                    <button
                      type="button"
                      onClick={() => void handleCancelTransaction(trx.id_transaksi)}
                      className="rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                    >
                      Batalkan
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
