'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';
import { downloadCsv } from '@/lib/client/export';

interface SalesReportData {
  periode: {
    start_date: string | null;
    end_date: string | null;
  };
  ringkasan: {
    jumlah_transaksi: number;
    total_penjualan: number;
    rata_rata_transaksi: number;
    total_pemasukan: number;
    total_pengeluaran: number;
    laba_bersih: number;
  };
  metode_bayar: Array<{
    metode_bayar: string;
    jumlah_transaksi: number;
    total_penjualan: number;
  }>;
  penjualan_harian: Array<{
    tanggal: string;
    jumlah_transaksi: number;
    total_penjualan: number;
  }>;
  produk_terlaris: Array<{
    id_produk: number;
    kode_produk: string;
    nama_produk: string;
    satuan: string;
    total_terjual: number;
    total_pendapatan: number;
  }>;
}

interface SalesReportProps {
  session: AuthSession;
  onSessionUpdate: (next: AuthSession | null) => void;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function SalesReport({ session, onSessionUpdate }: SalesReportProps) {
  const [report, setReport] = useState<SalesReportData | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [rbacError, setRbacError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(
    async (start = '', end = '') => {
      const params = new URLSearchParams();
      if (start) params.set('start_date', start);
      if (end) params.set('end_date', end);
      const qs = params.toString() ? `?${params.toString()}` : '';
      return apiFetch<SalesReportData>(
        `/api/pos/laporan/penjualan${qs}`,
        {},
        session,
        onSessionUpdate
      );
    },
    [session, onSessionUpdate]
  );

  const applyReport = useCallback(
    (res: Awaited<ReturnType<typeof fetchReport>>) => {
      if (res.status === 403) {
        setRbacError(
          `Akses Ditolak (403 Forbidden): Role "${session.user.role}" tidak diizinkan melihat Laporan Penjualan.`
        );
        setReport(null);
      } else {
        setRbacError(null);
        if (res.body.success && res.body.data) {
          setReport(res.body.data);
        }
      }
      setLoading(false);
    },
    [session.user.role]
  );

  const loadReport = useCallback(
    async (start = startDate, end = endDate) => {
      setLoading(true);
      const res = await fetchReport(start, end);
      applyReport(res);
    },
    [fetchReport, applyReport, startDate, endDate]
  );

  useEffect(() => {
    let active = true;
    void fetchReport().then((res) => {
      if (active) {
        applyReport(res);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchReport, applyReport]);

  function applyPreset(preset: 'today' | '7d' | 'month' | 'all') {
    const now = new Date();
    let s = '';
    let e = '';
    if (preset === 'today') {
      s = toIsoDate(now);
      e = toIsoDate(now);
    } else if (preset === '7d') {
      const past = new Date(now);
      past.setDate(now.getDate() - 6);
      s = toIsoDate(past);
      e = toIsoDate(now);
    } else if (preset === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      s = toIsoDate(first);
      e = toIsoDate(now);
    }
    setStartDate(s);
    setEndDate(e);
    void loadReport(s, e);
  }

  function handleExportCsv() {
    if (!report) return;
    downloadCsv(
      'laporan-produk-terlaris-fanapos.csv',
      ['Kode', 'Nama Produk', 'Terjual', 'Satuan', 'Total Pendapatan'],
      report.produk_terlaris.map((item) => [
        item.kode_produk,
        item.nama_produk,
        item.total_terjual,
        item.satuan,
        item.total_pendapatan,
      ])
    );
  }

  if (rbacError) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-5 text-sm text-amber-900 shadow-xs">
        <p className="font-semibold">Demonstrasi Kontrol RBAC Aktif</p>
        <p className="mt-1">{rbacError}</p>
      </div>
    );
  }

  const maxRevenue =
    report?.produk_terlaris.reduce(
      (max, item) => Math.max(max, Number(item.total_pendapatan || 0)),
      1
    ) ?? 1;

  const maxDailySales =
    report?.penjualan_harian.reduce(
      (max, d) => Math.max(max, Number(d.total_penjualan || 0)),
      1
    ) ?? 1;

  const totalPaymentSales =
    report?.metode_bayar.reduce(
      (sum, m) => sum + Number(m.total_penjualan || 0),
      0
    ) ?? 0;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Laporan Penjualan &amp; Analitik Produk
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Agregasi transaksi, detail_transaksi, dan catatan_keuangan PostgreSQL.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('today')}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => applyPreset('7d')}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => applyPreset('month')}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => applyPreset('all')}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Semua
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
            />
            <span className="text-xs text-slate-400">s/d</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => void loadReport(startDate, endDate)}
              className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Terapkan Filter
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!report || report.produk_terlaris.length === 0}
            className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 shadow-xs">
          Memuat laporan penjualan...
        </div>
      ) : report ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-900 p-5 text-white shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-200">
                Total Penjualan
              </p>
              <p className="mt-2.5 text-2xl font-bold">
                {formatRupiah(report.ringkasan.total_penjualan)}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {report.ringkasan.jumlah_transaksi} transaksi selesai
              </p>
            </div>
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Rata-rata Transaksi
              </p>
              <p className="mt-2.5 text-2xl font-bold text-slate-900">
                {formatRupiah(report.ringkasan.rata_rata_transaksi)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Nilai per struk</p>
            </div>
            <div className="rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-white to-indigo-50/50 p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700/80">
                Laba Bersih
              </p>
              <p className="mt-2.5 text-2xl font-bold text-indigo-700">
                {formatRupiah(report.ringkasan.laba_bersih)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Pemasukan dikurangi biaya</p>
            </div>
          </div>

          {/* Daily Sales Chart */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h4 className="text-sm font-bold text-slate-900">Grafik Penjualan Harian</h4>
            {report.penjualan_harian.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                Belum ada transaksi pada rentang tanggal yang dipilih.
              </p>
            ) : (
              <div className="mt-5 flex h-44 items-end gap-3 overflow-x-auto pb-2">
                {report.penjualan_harian.map((d) => {
                  const barPct = Math.max(
                    10,
                    Math.round((Number(d.total_penjualan) / maxDailySales) * 100)
                  );
                  return (
                    <div
                      key={d.tanggal}
                      className="flex min-w-[64px] flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="text-[10px] font-bold text-slate-700">
                        {formatRupiah(d.total_penjualan)}
                      </span>
                      <div className="flex h-28 w-full max-w-[44px] items-end rounded-xl bg-slate-100 p-1">
                        <div
                          className="w-full rounded-lg bg-gradient-to-t from-indigo-600 to-sky-400 transition-all"
                          style={{ height: `${barPct}%` }}
                          title={`${d.tanggal}: ${d.jumlah_transaksi} transaksi`}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">
                        {String(d.tanggal).slice(5, 10)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h4 className="text-sm font-bold text-slate-900">Produk Terlaris</h4>
              {report.produk_terlaris.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada data penjualan produk.
                </p>
              ) : (
                <ul className="mt-4 space-y-3.5">
                  {report.produk_terlaris.map((item, idx) => {
                    const pct = Math.min(
                      100,
                      Math.round((Number(item.total_pendapatan) / maxRevenue) * 100)
                    );
                    return (
                      <li key={item.id_produk} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-[11px] font-bold text-white">
                              #{idx + 1}
                            </span>
                            <div>
                              <p className="font-semibold text-slate-900">{item.nama_produk}</p>
                              <p className="text-xs text-slate-500">
                                {item.kode_produk} &bull; {item.total_terjual} {item.satuan} terjual
                              </p>
                            </div>
                          </div>
                          <span className="font-bold text-slate-900">
                            {formatRupiah(item.total_pendapatan)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-sky-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h4 className="text-sm font-bold text-slate-900">Distribusi Metode Bayar</h4>
              {report.metode_bayar.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada data metode bayar.
                </p>
              ) : (
                <ul className="mt-4 space-y-3.5">
                  {report.metode_bayar.map((m) => {
                    const sharePct =
                      totalPaymentSales > 0
                        ? Math.round((Number(m.total_penjualan) / totalPaymentSales) * 100)
                        : 0;
                    return (
                      <li key={m.metode_bayar} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-slate-900">{m.metode_bayar}</p>
                            <p className="text-xs text-slate-500">
                              {m.jumlah_transaksi} transaksi ({sharePct}%)
                            </p>
                          </div>
                          <span className="font-bold text-slate-900">
                            {formatRupiah(m.total_penjualan)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500"
                            style={{ width: `${sharePct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
