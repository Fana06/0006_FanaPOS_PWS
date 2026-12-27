'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';
import { downloadCsv } from '@/lib/client/export';

interface FinanceRecord {
  id_catatan: number;
  id_transaksi: number | null;
  kode_transaksi: string | null;
  jenis: 'pemasukan' | 'pengeluaran';
  jumlah: number;
  keterangan: string;
  tanggal: string;
}

interface FinanceMeta {
  total_pemasukan: number;
  total_pengeluaran: number;
  saldo_bersih: number;
}

interface FinanceManagerProps {
  session: AuthSession;
  onSessionUpdate: (next: AuthSession | null) => void;
}

const EXPENSE_PRESETS = [
  'Beli Bahan Baku',
  'Bayar Listrik & Air',
  'Kemasan & Plastik',
  'Gaji Harian Karyawan',
  'Modal Tambahan Kas',
];

export function FinanceManager({ session, onSessionUpdate }: FinanceManagerProps) {
  const [records, setRecords] = useState<FinanceRecord[]>([]);
  const [meta, setMeta] = useState<FinanceMeta>({
    total_pemasukan: 0,
    total_pengeluaran: 0,
    saldo_bersih: 0,
  });
  const [filterJenis, setFilterJenis] = useState('');
  const [search, setSearch] = useState('');
  const [jenis, setJenis] = useState<'pemasukan' | 'pengeluaran'>('pengeluaran');
  const [jumlah, setJumlah] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [rbacError, setRbacError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchFinanceSnapshot = useCallback(
    async (jenisFilter = '', query = '') => {
      const params = new URLSearchParams();
      if (jenisFilter) params.set('jenis', jenisFilter);
      if (query.trim()) params.set('search', query.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      return apiFetch<FinanceRecord[]>(`/api/pos/keuangan${qs}`, {}, session, onSessionUpdate);
    },
    [session, onSessionUpdate]
  );

  const applyFinanceSnapshot = useCallback(
    (res: Awaited<ReturnType<typeof fetchFinanceSnapshot>>) => {
      if (res.status === 403) {
        setRbacError(
          `Akses Ditolak (403 Forbidden): Role "${session.user.role}" tidak memiliki izin mengakses Catatan Keuangan.`
        );
        setRecords([]);
        return;
      }

      setRbacError(null);
      if (res.body.success && Array.isArray(res.body.data)) {
        setRecords(res.body.data);
        const m = res.body.meta as Partial<FinanceMeta> | undefined;
        if (m) {
          setMeta({
            total_pemasukan: Number(m.total_pemasukan || 0),
            total_pengeluaran: Number(m.total_pengeluaran || 0),
            saldo_bersih: Number(m.saldo_bersih || 0),
          });
        }
      }
    },
    [session.user.role]
  );

  const loadFinance = useCallback(
    async (jenisFilter = filterJenis, query = search) => {
      const res = await fetchFinanceSnapshot(jenisFilter, query);
      applyFinanceSnapshot(res);
    },
    [fetchFinanceSnapshot, applyFinanceSnapshot, filterJenis, search]
  );

  useEffect(() => {
    let active = true;
    void fetchFinanceSnapshot().then((res) => {
      if (active) {
        applyFinanceSnapshot(res);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchFinanceSnapshot, applyFinanceSnapshot]);

  function handleExportCsv() {
    downloadCsv(
      'arus-kas-fanapos.csv',
      ['Tanggal', 'Jenis', 'Jumlah', 'Keterangan', 'Kode Transaksi'],
      records.map((r) => [
        r.tanggal,
        r.jenis,
        r.jumlah,
        r.keterangan,
        r.kode_transaksi ?? '-',
      ])
    );
  }

  async function handleAddRecord(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const res = await apiFetch<FinanceRecord>(
      '/api/pos/keuangan',
      {
        method: 'POST',
        body: JSON.stringify({
          jenis,
          jumlah: Number(jumlah),
          keterangan,
        }),
      },
      session,
      onSessionUpdate
    );

    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal mencatat keuangan'}`,
      });
      return;
    }

    setJumlah('');
    setKeterangan('');
    setFeedback({ type: 'ok', text: 'Catatan keuangan berhasil disimpan' });
    await loadFinance();
  }

  async function handleDeleteRecord(id: number) {
    setFeedback(null);
    const res = await apiFetch(
      `/api/pos/keuangan/${id}`,
      { method: 'DELETE' },
      session,
      onSessionUpdate
    );

    if (!res.body.success) {
      setFeedback({
        type: 'err',
        text: `${res.status} - ${res.body.message || 'Gagal menghapus catatan'}`,
      });
      return;
    }

    setFeedback({ type: 'ok', text: 'Catatan keuangan dihapus' });
    await loadFinance();
  }

  if (rbacError) {
    return (
      <div className="rounded-2xl border border-[#e6d5b8] bg-[#f8f1e5] p-5 text-sm text-[#6b4414]">
        <p className="font-semibold">Demonstrasi Kontrol RBAC Aktif</p>
        <p className="mt-1">{rbacError}</p>
      </div>
    );
  }

  const totalFlow = meta.total_pemasukan + meta.total_pengeluaran;
  const inflowPct =
    totalFlow > 0 ? Math.round((meta.total_pemasukan / totalFlow) * 100) : 50;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl bg-[#1c1b1a] p-6 text-white lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            Saldo Kas Bersih
          </p>
          <p className="mt-2.5 text-3xl font-bold tracking-tight">
            {formatRupiah(meta.saldo_bersih)}
          </p>
          <div className="mt-4 space-y-1.5 text-xs text-stone-300">
            <div className="flex justify-between">
              <span>Pemasukan ({inflowPct}%)</span>
              <span>Pengeluaran ({100 - inflowPct}%)</span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-stone-700">
              <div className="bg-[#64829c]" style={{ width: `${inflowPct}%` }} />
              <div className="flex-1 bg-[#b85038]" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-[#eff2f5] p-6 lg:col-span-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#394b59]">
            Total Pemasukan
          </p>
          <p className="mt-2.5 text-2xl font-bold text-[#2c3e50]">
            {formatRupiah(meta.total_pemasukan)}
          </p>
          <p className="mt-1 text-xs text-stone-500">Kas masuk &amp; penjualan</p>
        </div>

        <div className="rounded-2xl border border-[#e6d5c8] bg-[#faf3ef] p-6 lg:col-span-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8c4330]">
            Total Pengeluaran
          </p>
          <p className="mt-2.5 text-2xl font-bold text-[#a6442c]">
            {formatRupiah(meta.total_pengeluaran)}
          </p>
          <p className="mt-1 text-xs text-stone-500">Biaya bahan &amp; operasional</p>
        </div>
      </div>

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

      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">
              Catat Pemasukan / Pengeluaran
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">RBAC: Pemilik UMKM</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setKeterangan(preset);
                  setJenis(preset === 'Modal Tambahan Kas' ? 'pemasukan' : 'pengeluaran');
                }}
                className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-100"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleAddRecord} className="mt-4 grid gap-3 sm:grid-cols-4">
          <select
            value={jenis}
            onChange={(e) => setJenis(e.target.value as 'pemasukan' | 'pengeluaran')}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-zinc-900"
          >
            <option value="pengeluaran">Pengeluaran</option>
            <option value="pemasukan">Pemasukan</option>
          </select>
          <input
            type="number"
            min={1}
            required
            placeholder="Nominal (Rp)"
            value={jumlah}
            onChange={(e) => setJumlah(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm text-zinc-900"
          />
          <input
            type="text"
            required
            placeholder="Keterangan (mis. Beli bahan baku)"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            className="rounded-xl border border-stone-300 px-3 py-2.5 text-sm text-zinc-900 sm:col-span-2"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#b85038] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#9e422c] sm:w-fit"
          >
            Simpan Catatan
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-zinc-900">
            Riwayat Arus Kas ({records.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            <select
              value={filterJenis}
              onChange={(e) => {
                const next = e.target.value;
                setFilterJenis(next);
                void loadFinance(next, search);
              }}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900"
            >
              <option value="">Semua Jenis</option>
              <option value="pemasukan">Pemasukan</option>
              <option value="pengeluaran">Pengeluaran</option>
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari keterangan..."
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs text-zinc-900"
            />
            <button
              type="button"
              onClick={() => void loadFinance(filterJenis, search)}
              className="rounded-xl bg-[#1c1b1a] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Cari
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={records.length === 0}
              className="rounded-xl border border-stone-300 bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-200 disabled:opacity-50"
            >
              Export CSV
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-500">
            Belum ada catatan keuangan.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {records.map((rec) => (
              <li
                key={rec.id_catatan}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-zinc-900">{rec.keterangan}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {rec.tanggal} &bull;{' '}
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        rec.jenis === 'pemasukan'
                          ? 'bg-[#eff2f5] text-[#2c3e50]'
                          : 'bg-[#faf0ee] text-[#9d4330]'
                      }`}
                    >
                      {rec.jenis}
                    </span>
                    {rec.kode_transaksi ? ` (${rec.kode_transaksi})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-bold ${
                      rec.jenis === 'pemasukan' ? 'text-[#2c3e50]' : 'text-[#a6442c]'
                    }`}
                  >
                    {rec.jenis === 'pemasukan' ? '+' : '-'}
                    {formatRupiah(rec.jumlah)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRecord(rec.id_catatan)}
                    className="rounded-lg border border-[#e5c2bd] bg-[#faf0ee] px-2.5 py-1 text-xs font-semibold text-[#9d4330] hover:bg-[#f2dcd8]"
                  >
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
