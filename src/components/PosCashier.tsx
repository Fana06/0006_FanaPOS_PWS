'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';

interface Produk {
  id_produk: number;
  id_kategori?: number;
  nama_kategori?: string;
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

interface ReceiptSnapshot {
  kode_transaksi: string;
  tanggal: string;
  metode_bayar: string;
  total_harga: number;
  jumlah_bayar: number;
  kembalian: number;
  items: CartItem[];
}

interface PosCashierProps {
  session: AuthSession;
  onSessionUpdate: (next: AuthSession | null) => void;
}

function getCategoryTileStyle(category?: string) {
  const normalized = (category || '').toLowerCase();
  if (normalized.includes('minum')) {
    return { bg: 'bg-[#eef2f5]', text: 'text-[#394b59]', ring: 'border-[#dce3e8]' };
  }
  if (normalized.includes('makan')) {
    return { bg: 'bg-[#f6efec]', text: 'text-[#7d4939]', ring: 'border-[#e8dad4]' };
  }
  if (normalized.includes('sembako')) {
    return { bg: 'bg-[#f4f0e6]', text: 'text-[#6e5c37]', ring: 'border-[#e5decb]' };
  }
  return { bg: 'bg-stone-100', text: 'text-stone-700', ring: 'border-stone-200' };
}

export function PosCashier({ session, onSessionUpdate }: PosCashierProps) {
  const [products, setProducts] = useState<Produk[]>([]);
  const [history, setHistory] = useState<Transaksi[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [metode, setMetode] = useState('Tunai');
  const [jumlahBayar, setJumlahBayar] = useState('');
  const [searchHistory, setSearchHistory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [receiptModal, setReceiptModal] = useState<ReceiptSnapshot | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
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

  function addProductToCart(product: Produk) {
    if (product.stok <= 0) return;
    setFeedback(null);

    setCart((prev) => {
      const existing = prev.find((item) => item.id_produk === product.id_produk);
      if (existing) {
        if (existing.jumlah >= product.stok) return prev;
        return prev.map((item) =>
          item.id_produk === product.id_produk
            ? { ...item, jumlah: item.jumlah + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          id_produk: product.id_produk,
          nama_produk: product.nama_produk,
          harga: Number(product.harga),
          jumlah: 1,
        },
      ];
    });
  }

  function updateCartQty(idProduk: number, delta: number) {
    const prod = products.find((p) => p.id_produk === idProduk);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id_produk !== idProduk) return item;
          const nextQty = item.jumlah + delta;
          if (prod && nextQty > prod.stok) return item;
          return { ...item, jumlah: nextQty };
        })
        .filter((item) => item.jumlah > 0)
    );
  }

  const categories = [
    'Semua',
    ...Array.from(
      new Set(products.map((p) => p.nama_kategori || 'Umum').filter(Boolean))
    ),
  ];

  const filteredProducts = products.filter((p) => {
    const matchesKat =
      selectedCategory === 'Semua' || (p.nama_kategori || 'Umum') === selectedCategory;
    const q = catalogSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.nama_produk.toLowerCase().includes(q) ||
      p.kode_produk.toLowerCase().includes(q);
    return matchesKat && matchesQuery;
  });

  const totalBelanja = cart.reduce((sum, item) => sum + item.harga * item.jumlah, 0);
  const nominalBayarNum = jumlahBayar.trim() ? Number(jumlahBayar) : totalBelanja;
  const estimasiKembalian = Math.max(0, nominalBayarNum - totalBelanja);

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (cart.length === 0) return;

    const payload: Record<string, unknown> = {
      metode_bayar: metode,
      items: cart.map((item) => ({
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

    const receipt: ReceiptSnapshot = {
      kode_transaksi: res.body.data.kode_transaksi,
      tanggal: new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date()),
      metode_bayar: metode,
      total_harga: res.body.data.total_harga,
      jumlah_bayar: jumlahBayar.trim()
        ? Number(jumlahBayar)
        : res.body.data.total_harga,
      kembalian: res.body.data.kembalian ?? 0,
      items: [...cart],
    };

    setReceiptModal(receipt);
    setFeedback({
      type: 'ok',
      text: `Transaksi ${receipt.kode_transaksi} sukses (${formatRupiah(
        receipt.total_harga
      )}). Stok otomatis berkurang.`,
    });
    setCart([]);
    setJumlahBayar('');
    await loadData();
  }

  async function copyReceiptText() {
    if (!receiptModal) return;
    const lines = [
      `STRUK PEMBAYARAN - ${session.user.nama_usaha}`,
      `Kode: ${receiptModal.kode_transaksi}`,
      `Waktu: ${receiptModal.tanggal}`,
      `Kasir: ${session.user.nama_lengkap}`,
      '--------------------------------',
      ...receiptModal.items.map(
        (i) =>
          `${i.nama_produk} x${i.jumlah} = ${formatRupiah(i.harga * i.jumlah)}`
      ),
      '--------------------------------',
      `Total     : ${formatRupiah(receiptModal.total_harga)}`,
      `Bayar     : ${formatRupiah(receiptModal.jumlah_bayar)} (${receiptModal.metode_bayar})`,
      `Kembalian : ${formatRupiah(receiptModal.kembalian)}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 1800);
    } catch {
      // Abaikan jika clipboard ditolak
    }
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
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-stone-300 bg-stone-100 text-zinc-900'
              : 'border-[#e5c2bd] bg-[#faf0ee] text-[#8b3a2e]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Matte Product Grid */}
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">
                Pilih Produk Kasir
              </h3>
              <p className="text-xs text-stone-500">
                Klik kartu produk untuk langsung memasukkan ke keranjang
              </p>
            </div>
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Cari produk / kode..."
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white sm:w-52"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-[#1c1b1a] text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
              Tidak ada produk sesuai filter.
            </p>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((p) => {
                const inCart = cart.find((item) => item.id_produk === p.id_produk);
                const outOfStock = p.stok <= 0;
                const tile = getCategoryTileStyle(p.nama_kategori);
                return (
                  <button
                    key={p.id_produk}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addProductToCart(p)}
                    className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition active:scale-[0.98] ${
                      outOfStock
                        ? 'cursor-not-allowed border-stone-200 bg-stone-50 opacity-60'
                        : inCart
                        ? 'border-[#1c1b1a] bg-[#f9f8f4] ring-1 ring-[#1c1b1a]'
                        : 'border-stone-200 bg-white hover:border-stone-400'
                    }`}
                  >
                    <div>
                      <div className={`mb-2.5 flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${tile.bg} ${tile.ring}`}>
                        <span className={`font-mono text-[10px] font-bold ${tile.text}`}>
                          {p.kode_produk}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            p.stok <= 5
                              ? 'bg-[#f5e3db] text-[#943f2c]'
                              : 'bg-white text-stone-700'
                          }`}
                        >
                          Stok {p.stok}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-sm font-bold text-zinc-900">
                        {p.nama_produk}
                      </p>
                      <p className="mt-0.5 text-[11px] text-stone-400">
                        {p.nama_kategori || 'Umum'} &bull; {p.satuan}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm font-bold text-[#2c3e50]">
                        {formatRupiah(p.harga)}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          inCart
                            ? 'bg-[#b85038] text-white'
                            : 'bg-stone-100 text-zinc-800 group-hover:bg-[#1c1b1a] group-hover:text-white'
                        }`}
                      >
                        {inCart ? `${inCart.jumlah}x` : '+ Tambah'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Matte Receipt Cart + Checkout */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Keranjang &amp; Bayar</h3>
              <p className="text-xs text-stone-500">Transaksi atomik PostgreSQL</p>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="rounded-lg bg-[#faf0ee] px-2.5 py-1 text-xs font-semibold text-[#9d4330] hover:bg-[#f2dcd8]"
              >
                Kosongkan
              </button>
            )}
          </div>

          <form onSubmit={handleCheckout} className="mt-4 space-y-4">
            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-xs text-stone-500">
                Keranjang masih kosong. Klik salah satu produk di sebelah kiri untuk mulai transaksi.
              </div>
            ) : (
              <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <li
                    key={item.id_produk}
                    className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-[#f9f8f4] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-zinc-900">{item.nama_produk}</p>
                      <p className="text-stone-500">
                        {formatRupiah(item.harga)} &times; {item.jumlah} ={' '}
                        <span className="font-semibold text-zinc-900">
                          {formatRupiah(item.harga * item.jumlah)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id_produk, -1)}
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1 font-bold hover:bg-stone-100"
                      >
                        -
                      </button>
                      <span className="w-5 text-center font-bold">{item.jumlah}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id_produk, 1)}
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1 font-bold hover:bg-stone-100"
                      >
                        +
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="rounded-xl bg-[#1c1b1a] p-4 text-white">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-stone-400">Total Tagihan</span>
                <span className="text-xs text-stone-300">{cart.length} jenis item</span>
              </div>
              <p className="mt-1 text-2xl font-bold tracking-tight">
                {formatRupiah(totalBelanja)}
              </p>
              {cart.length > 0 && metode === 'Tunai' && nominalBayarNum >= totalBelanja && (
                <p className="mt-1 text-xs text-stone-300">
                  Estimasi Kembalian: {formatRupiah(estimasiKembalian)}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Metode Bayar
                </label>
                <select
                  value={metode}
                  onChange={(e) => setMetode(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                >
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Transfer">Transfer</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Nominal Bayar
                </label>
                <input
                  type="number"
                  min={0}
                  value={jumlahBayar}
                  onChange={(e) => setJumlahBayar(e.target.value)}
                  placeholder={`${totalBelanja}`}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                />
              </div>
            </div>

            {metode === 'Tunai' && totalBelanja > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setJumlahBayar(String(totalBelanja))}
                  className="rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-900 hover:bg-stone-200"
                >
                  Uang Pas
                </button>
                {[20000, 50000, 100000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setJumlahBayar(String(preset))}
                    className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    {formatRupiah(preset)}
                  </button>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={cart.length === 0}
              className="w-full rounded-xl bg-[#b85038] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#9e422c] disabled:opacity-50"
            >
              Proses Pembayaran ({formatRupiah(totalBelanja)})
            </button>
          </form>
        </div>
      </div>

      {/* Receipt Preview Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="animate-float-in w-full max-w-md rounded-2xl border border-stone-300 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-dashed border-stone-300 pb-4">
              <div>
                <span className="rounded bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                  Struk Digital FanaPOS
                </span>
                <h4 className="mt-1.5 text-base font-bold text-zinc-900">
                  {session.user.nama_usaha}
                </h4>
                <p className="text-xs text-stone-500">
                  {receiptModal.kode_transaksi} &bull; {receiptModal.tanggal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200"
              >
                Tutup
              </button>
            </div>

            <ul className="my-4 space-y-2 border-b border-dashed border-stone-300 pb-4 text-sm">
              {receiptModal.items.map((item) => (
                <li key={item.id_produk} className="flex justify-between">
                  <span className="text-stone-700">
                    {item.nama_produk} &times;{item.jumlah}
                  </span>
                  <span className="font-semibold text-zinc-900">
                    {formatRupiah(item.harga * item.jumlah)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between font-bold text-zinc-900">
                <span>Total Tagihan</span>
                <span>{formatRupiah(receiptModal.total_harga)}</span>
              </div>
              <div className="flex justify-between text-xs text-stone-600">
                <span>Bayar ({receiptModal.metode_bayar})</span>
                <span>{formatRupiah(receiptModal.jumlah_bayar)}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-[#2c3e50]">
                <span>Kembalian</span>
                <span>{formatRupiah(receiptModal.kembalian)}</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void copyReceiptText()}
                className="rounded-xl border border-stone-300 bg-stone-100 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-200"
              >
                {copiedReceipt ? 'Struk Tersalin ✓' : 'Salin Teks Struk'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-[#1c1b1a] py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                Cetak Struk
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-zinc-900">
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
              className="rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800"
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
              className="w-40 rounded-xl border border-stone-300 px-3 py-1.5 text-xs text-zinc-800"
            />
            <button
              type="button"
              onClick={() => void loadData(searchHistory, statusFilter)}
              className="rounded-xl bg-[#1c1b1a] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Cari
            </button>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-500">
            Belum ada transaksi.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {history.slice(0, 10).map((trx) => (
              <div
                key={trx.id_transaksi}
                className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#f9f8f4] px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-bold text-zinc-900">{trx.kode_transaksi}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {trx.metode_bayar} &bull;{' '}
                    <span
                      className={`rounded px-2 py-0.5 font-semibold ${
                        trx.status === 'dibatalkan'
                          ? 'bg-[#faf0ee] text-[#9d4330]'
                          : 'bg-[#eff2f5] text-[#2c3e50]'
                      }`}
                    >
                      {trx.status}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-900">
                    {formatRupiah(trx.total_harga)}
                  </span>
                  {trx.status === 'selesai' && (
                    <button
                      type="button"
                      onClick={() => void handleCancelTransaction(trx.id_transaksi)}
                      className="rounded-lg border border-[#e5c2bd] bg-white px-2.5 py-1 text-xs font-semibold text-[#9d4330] hover:bg-[#faf0ee]"
                    >
                      Batalkan
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
