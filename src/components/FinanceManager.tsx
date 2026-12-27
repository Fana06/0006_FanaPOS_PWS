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
  const [editingId, setEditingId] = useState<number | null>(null);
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

  function resetRecordForm() {
    setEditingId(null);
    setJenis('pengeluaran');
    setJumlah('');
    setKeterangan('');
  }

  function startEditRecord(rec: FinanceRecord) {
    setEditingId(rec.id_catatan);
    setJenis(rec.jenis);
    setJumlah(String(rec.jumlah));
    setKeterangan(rec.keterangan);
    setFeedback(null);
  }

  async function handleAddRecord(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const isEditing = editingId !== null;
    const url = isEditing ? `/api/pos/keuangan/${editingId}` : '/api/pos/keuangan';
    const method = isEditing ? 'PUT' : 'POST';

    const res = await apiFetch<FinanceRecord>(
      url,
      {
        method,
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

    resetRecordForm();
    setFeedback({
      type: 'ok',
      text: isEditing
        ? 'Catatan keuangan berhasil diperbarui'
        : 'Catatan keuangan berhasil disimpan',
    });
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

  const totalFlow = meta.total_pemasukan + meta.total_pengeluaran;
  const inflowPct =
    totalFlow > 0 ? Math.round((meta.total_pemasukan / totalFlow) * 100) : 50;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl bg-[#0EA5E9] p-6 text-white shadow-sm shadow-sky-200 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-100">
            Saldo Kas Bersih
          </p>
          <p className="mt-2.5 text-3xl font-bold tracking-tight">
            {formatRupiah(meta.saldo_bersih)}
          </p>
          <div className="mt-4 space-y-1.5 text-xs text-white/95">
            <div className="flex justify-between">
              <span>Pemasukan ({inflowPct}%)</span>
              <span>Pengeluaran ({100 - inflowPct}%)</span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-sky-700/30">
              <div className="bg-white" style={{ width: `${inflowPct}%` }} />
              <div className="flex-1 bg-[#FF6B6B]" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-[#EFF8FF] p-6 lg:col-span-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0369a1]">
            Total Pemasukan
          </p>
          <p className="mt-2.5 text-2xl font-bold text-[#0284c7]">
            {formatRupiah(meta.total_pemasukan)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Kas masuk &amp; penjualan</p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-[#FFF1F2] p-6 lg:col-span-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#be123c]">
            Total Pengeluaran
          </p>
          <p className="mt-2.5 text-2xl font-bold text-[#FF6B6B]">
            {formatRupiah(meta.total_pengeluaran)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Biaya bahan &amp; operasional</p>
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

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {editingId !== null ? 'Edit Catatan Keuangan' : 'Catat Pemasukan / Pengeluaran'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">RBAC: Pemilik UMKM</p>
          </div>
          {editingId !== null && (
            <button
              type="button"
              onClick={resetRecordForm}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
            >
              Batal Edit
            </button>
          )}
          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setKeterangan(preset);
                  setJenis(preset === 'Modal Tambahan Kas' ? 'pemasukan' : 'pengeluaran');
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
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
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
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
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
          />
          <input
            type="text"
            required
            placeholder="Keterangan (mis. Beli bahan baku)"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 sm:col-span-2"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#FF6B6B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-200 hover:bg-[#FA5252] sm:w-fit"
          >
            {editingId !== null ? 'Perbarui Catatan' : 'Simpan Catatan'}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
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
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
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
              className="rounded-xl bg-[#0EA5E9] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7]"
            >
              Cari
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={records.length === 0}
              className="rounded-xl border border-sky-200 bg-[#EFF8FF] px-3 py-1.5 text-xs font-semibold text-[#0284c7] hover:bg-sky-100 disabled:opacity-50"
            >
              Export CSV
            </button>
          </div>
        </div>

        {records.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            Belum ada catatan keuangan.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {records.map((rec) => (
              <li
                key={rec.id_catatan}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{rec.keterangan}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {rec.tanggal} &bull;{' '}
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        rec.jenis === 'pemasukan'
                          ? 'bg-[#EFF8FF] text-[#0284c7]'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {rec.jenis}
                    </span>
                    {rec.kode_transaksi ? ` (${rec.kode_transaksi})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-bold ${
                      rec.jenis === 'pemasukan' ? 'text-[#0284c7]' : 'text-[#e11d48]'
                    }`}
                  >
                    {rec.jenis === 'pemasukan' ? '+' : '-'}
                    {formatRupiah(rec.jumlah)}
                  </span>
                  {!rec.id_transaksi && (
                    <button
                      type="button"
                      onClick={() => startEditRecord(rec)}
                      className="rounded-lg border border-sky-200 bg-[#EFF8FF] px-2.5 py-1 text-xs font-semibold text-[#0284c7] hover:bg-sky-100"
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDeleteRecord(rec.id_catatan)}
                    className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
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
