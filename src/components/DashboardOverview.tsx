'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, AuthSession, formatRupiah } from '@/lib/client/api';

interface DashboardData {
  transaksi_hari_ini: number;
  penjualan_hari_ini: number;
  total_produk: number;
  jumlah_stok_menipis: number;
  pemasukan_bulan_ini: number;
  pengeluaran_bulan_ini: number;
  laba_bulan_ini: number;
  produk_stok_menipis: Array<{
    id_produk: number;
    kode_produk: string;
    nama_produk: string;
    stok: number;
    satuan: string;
  }>;
  transaksi_terbaru: Array<{
    id_transaksi: number;
    kode_transaksi: string;
    tanggal: string;
    total_harga: number;
    metode_bayar: string;
    status: string;
  }>;
}

interface GatewayHealth {
  gateway?: { status: string; upstream_url: string };
  backend?: { database?: { connected: boolean } };
}

interface DashboardOverviewProps {
  session: AuthSession;
  onSessionUpdate: (next: AuthSession | null) => void;
}

export function DashboardOverview({ session, onSessionUpdate }: DashboardOverviewProps) {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [health, setHealth] = useState<GatewayHealth | null>(null);
  const [rateInfo, setRateInfo] = useState<string>('-');
  const [rbacNotice, setRbacNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboardSnapshot = useCallback(async () => {
    const [healthRes, dashRes] = await Promise.all([
      apiFetch<GatewayHealth>('/api/gateway/health'),
      apiFetch<DashboardData>('/api/pos/laporan/dashboard', {}, session, onSessionUpdate),
    ]);
    return { healthRes, dashRes };
  }, [session, onSessionUpdate]);

  const applyDashboardSnapshot = useCallback(
    ({
      healthRes,
      dashRes,
    }: Awaited<ReturnType<typeof fetchDashboardSnapshot>>) => {
      if (healthRes.body.data) {
        setHealth(healthRes.body.data);
      }

      const limit = dashRes.headers.get('X-RateLimit-Limit');
      const rem = dashRes.headers.get('X-RateLimit-Remaining');
      if (limit && rem) {
        setRateInfo(`${rem}/${limit} req`);
      }

      if (dashRes.status === 403) {
        setRbacNotice(
          `Akses Ditolak (403 Forbidden): Role "${session.user.role}" tidak diizinkan mengakses laporan keuangan pemilik UMKM.`
        );
        setDashboard(null);
      } else {
        setRbacNotice(null);
        if (dashRes.body.success && dashRes.body.data) {
          setDashboard(dashRes.body.data);
        }
      }

      setLoading(false);
    },
    [session.user.role]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    const snapshot = await fetchDashboardSnapshot();
    applyDashboardSnapshot(snapshot);
  }, [fetchDashboardSnapshot, applyDashboardSnapshot]);

  useEffect(() => {
    let active = true;
    void fetchDashboardSnapshot().then((snapshot) => {
      if (active) {
        applyDashboardSnapshot(snapshot);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchDashboardSnapshot, applyDashboardSnapshot]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${
              health?.backend?.database?.connected
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            PostgreSQL: {health?.backend?.database?.connected ? 'Connected' : 'Checking'}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 font-medium text-slate-700">
            Upstream: {health?.gateway?.upstream_url || 'Local API'}
          </span>
          <span className="rounded-full bg-sky-50 px-3 py-1.5 font-semibold text-sky-700 ring-1 ring-sky-200/70">
            Gateway Rate Limit Sisa: {rateInfo}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Muat Ulang
        </button>
      </div>

      {rbacNotice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-5 text-sm text-amber-900 shadow-xs">
          <p className="font-semibold">Demonstrasi Kontrol RBAC Aktif</p>
          <p className="mt-1">{rbacNotice}</p>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500 shadow-xs">
          Memuat data dashboard dari PostgreSQL melalui Gateway...
        </div>
      ) : dashboard ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-slate-800 to-slate-600" />
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Penjualan Hari Ini
              </p>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
                {formatRupiah(dashboard.penjualan_hari_ini)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {dashboard.transaksi_hari_ini} transaksi selesai
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/40 p-5 shadow-xs transition hover:shadow-md">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700/80">
                Laba Bulan Ini
              </p>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-emerald-700">
                {formatRupiah(dashboard.laba_bulan_ini)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Masuk {formatRupiah(dashboard.pemasukan_bulan_ini)}
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-indigo-500" />
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Total Produk
              </p>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
                {dashboard.total_produk}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">Tersimpan di katalog PostgreSQL</p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-rose-200/80 bg-gradient-to-br from-white to-rose-50/40 p-5 shadow-xs transition hover:shadow-md">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-500 to-orange-500" />
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-700/80">
                Stok Menipis (&le; 5)
              </p>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-rose-600">
                {dashboard.jumlah_stok_menipis}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">Perlu restock segera</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Peringatan Stok Menipis</h3>
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                  {dashboard.produk_stok_menipis.length} item
                </span>
              </div>
              {dashboard.produk_stok_menipis.length === 0 ? (
                <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  Semua stok produk aman.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {dashboard.produk_stok_menipis.map((item) => (
                    <li
                      key={item.id_produk}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{item.nama_produk}</p>
                        <p className="font-mono text-xs text-slate-400">{item.kode_produk}</p>
                      </div>
                      <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200/70">
                        Sisa {item.stok} {item.satuan}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Transaksi Terbaru</h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  Terbaru
                </span>
              </div>
              {dashboard.transaksi_terbaru.length === 0 ? (
                <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada transaksi tercatat.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {dashboard.transaksi_terbaru.map((trx) => (
                    <li
                      key={trx.id_transaksi}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{trx.kode_transaksi}</p>
                        <p className="text-xs text-slate-500">
                          {trx.metode_bayar} &bull;{' '}
                          <span
                            className={
                              trx.status === 'dibatalkan'
                                ? 'font-medium text-rose-600'
                                : 'font-medium text-emerald-700'
                            }
                          >
                            {trx.status}
                          </span>
                        </p>
                      </div>
                      <span className="font-bold text-slate-900">
                        {formatRupiah(trx.total_harga)}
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
