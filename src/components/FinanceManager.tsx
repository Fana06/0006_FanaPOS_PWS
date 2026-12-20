'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';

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
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <p className="font-semibold">Demonstrasi Kontrol RBAC Aktif</p>
        <p className="mt-1">{rbacError}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {formatRupiah(meta.total_pemasukan)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
          <p className="mt-2 text-2xl font-bold text-rose-600">
            {formatRupiah(meta.total_pengeluaran)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Bersih</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatRupiah(meta.saldo_bersih)}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Catat Pemasukan / Pengeluaran (RBAC: Pemilik UMKM)
        </h3>
        <form onSubmit={handleAddRecord} className="mt-4 grid gap-3 sm:grid-cols-4">
          <select
            value={jenis}
            onChange={(e) => setJenis(e.target.value as 'pemasukan' | 'pengeluaran')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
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
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
          <input
            type="text"
            required
            placeholder="Keterangan (mis. Beli bahan baku)"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 sm:col-span-2"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 sm:w-fit"
          >
            Simpan Catatan
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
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
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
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
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => void loadFinance(filterJenis, search)}
              className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              Cari
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada catatan keuangan.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {records.map((rec) => (
              <li
                key={rec.id_catatan}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">{rec.keterangan}</p>
                  <p className="text-xs text-slate-500">
                    {rec.tanggal} &bull; {rec.jenis}
                    {rec.kode_transaksi ? ` (${rec.kode_transaksi})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-semibold ${
                      rec.jenis === 'pemasukan' ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {rec.jenis === 'pemasukan' ? '+' : '-'}
                    {formatRupiah(rec.jumlah)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRecord(rec.id_catatan)}
                    className="rounded-lg border border-rose-200 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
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
