'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Laporan Penjualan &amp; Produk Terlaris
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Agregasi langsung dari tabel transaksi, detail_transaksi, dan catatan_keuangan PostgreSQL.
          </p>
        </div>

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
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 shadow-xs">
          Memuat laporan penjualan...
        </div>
      ) : report ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-slate-800 to-slate-600" />
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Total Penjualan
              </p>
              <p className="mt-2.5 text-2xl font-bold text-slate-900">
                {formatRupiah(report.ringkasan.total_penjualan)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {report.ringkasan.jumlah_transaksi} transaksi selesai
              </p>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-indigo-500" />
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Rata-rata Transaksi
              </p>
              <p className="mt-2.5 text-2xl font-bold text-slate-900">
                {formatRupiah(report.ringkasan.rata_rata_transaksi)}
              </p>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/40 p-5 shadow-xs">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700/80">
                Laba Bersih
              </p>
              <p className="mt-2.5 text-2xl font-bold text-emerald-700">
                {formatRupiah(report.ringkasan.laba_bersih)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h4 className="text-sm font-bold text-slate-900">Produk Terlaris</h4>
              {report.produk_terlaris.length === 0 ? (
                <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada data penjualan produk.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {report.produk_terlaris.map((item) => {
                    const pct = Math.min(
                      100,
                      Math.round((Number(item.total_pendapatan) / maxRevenue) * 100)
                    );
                    return (
                      <li key={item.id_produk} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-slate-900">{item.nama_produk}</p>
                            <p className="text-xs text-slate-500">
                              {item.kode_produk} &bull; {item.total_terjual} {item.satuan} terjual
                            </p>
                          </div>
                          <span className="font-bold text-slate-900">
                            {formatRupiah(item.total_pendapatan)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h4 className="text-sm font-bold text-slate-900">Metode Pembayaran</h4>
              {report.metode_bayar.length === 0 ? (
                <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada data metode bayar.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {report.metode_bayar.map((m) => (
                    <li
                      key={m.metode_bayar}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{m.metode_bayar}</p>
                        <p className="text-xs text-slate-500">
                          {m.jumlah_transaksi} transaksi
                        </p>
                      </div>
                      <span className="font-bold text-slate-900">
                        {formatRupiah(m.total_penjualan)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
