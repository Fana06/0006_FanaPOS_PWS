'use client';

import { useCallback, useEffect, useState } from 'react';
import type { TabKey } from '@/app/page';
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
  onNavigateTab?: (tab: TabKey) => void;
}

export function DashboardOverview({
  session,
  onSessionUpdate,
  onNavigateTab,
}: DashboardOverviewProps) {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [health, setHealth] = useState<GatewayHealth | null>(null);
  const [rateRem, setRateRem] = useState<number | null>(null);
  const [rateLimit, setRateLimit] = useState<number | null>(null);
  const [rbacNotice, setRbacNotice] = useState<string | null>(null);
  const [copiedGateway, setCopiedGateway] = useState(false);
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

      const limit = Number(dashRes.headers.get('X-RateLimit-Limit'));
      const rem = Number(dashRes.headers.get('X-RateLimit-Remaining'));
      if (!Number.isNaN(limit) && limit > 0 && !Number.isNaN(rem)) {
        setRateLimit(limit);
        setRateRem(rem);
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

  async function copyGatewayUrl() {
    const target = health?.gateway?.upstream_url || window.location.origin;
    try {
      await navigator.clipboard.writeText(target);
      setCopiedGateway(true);
      setTimeout(() => setCopiedGateway(false), 1800);
    } catch {
      // Abaikan jika clipboard ditolak
    }
  }

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const ratePercent =
    rateLimit && rateRem !== null ? Math.round((rateRem / rateLimit) * 100) : 100;

  return (
    <div className="space-y-6">
      {/* Executive Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 p-6 text-white shadow-lg sm:p-7">
        <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-indigo-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              {todayFormatted}
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Halo, {session.user.nama_lengkap}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Pantau performa <span className="font-semibold text-white">{session.user.nama_usaha}</span> atau langsung buka terminal kasir.
            </p>
          </div>

          {onNavigateTab && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('kasir')}
                className="rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-950/40 transition hover:bg-indigo-400"
              >
                + Buka Kasir Cepat
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('produk')}
                className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                Kelola Produk
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('keuangan')}
                className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                Catat Kas
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('laporan')}
                className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                Lihat Laporan
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Gateway Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold ${
              health?.backend?.database?.connected
                ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-current" />
            PostgreSQL: {health?.backend?.database?.connected ? 'Connected' : 'Checking'}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 font-medium text-slate-700">
            Upstream: {health?.gateway?.upstream_url || 'Local API'}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
            <span>
              Rate Limit: {rateRem !== null && rateLimit ? `${rateRem}/${rateLimit} req` : '-'}
            </span>
            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-indigo-200">
              <span
                className="block h-full rounded-full bg-indigo-600"
                style={{ width: `${ratePercent}%` }}
              />
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void copyGatewayUrl()}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            {copiedGateway ? 'URL Tersalin ✓' : 'Salin Upstream URL'}
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Muat Ulang
          </button>
        </div>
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
          {/* Asymmetric Bento KPI Grid */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 to-blue-600 p-6 text-white shadow-md shadow-indigo-600/20 lg:col-span-5">
              <div className="pointer-events-none absolute -right-10 -bottom-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-100">
                Penjualan Hari Ini
              </p>
              <p className="mt-3 text-3xl font-bold tracking-tight">
                {formatRupiah(dashboard.penjualan_hari_ini)}
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                <span>{dashboard.transaksi_hari_ini} transaksi selesai</span>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Laba Bulan Ini
                </p>
                <p className="mt-2.5 text-2xl font-bold text-indigo-700">
                  {formatRupiah(dashboard.laba_bulan_ini)}
                </p>
              </div>
              <div className="mt-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Masuk: {formatRupiah(dashboard.pemasukan_bulan_ini)}</span>
                  <span>Keluar: {formatRupiah(dashboard.pengeluaran_bulan_ini)}</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="bg-indigo-600"
                    style={{
                      width: `${
                        dashboard.pemasukan_bulan_ini + dashboard.pengeluaran_bulan_ini > 0
                          ? Math.round(
                              (dashboard.pemasukan_bulan_ini /
                                (dashboard.pemasukan_bulan_ini +
                                  dashboard.pengeluaran_bulan_ini)) *
                                100
                            )
                          : 50
                      }%`,
                    }}
                  />
                  <div className="flex-1 bg-rose-400" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:col-span-3 lg:grid-cols-1">
              <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-white to-sky-50/70 p-4 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-sky-700/80">
                  Total Produk
                </p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900">
                  {dashboard.total_produk}
                </p>
                <p className="text-[11px] text-slate-500">SKU aktif PostgreSQL</p>
              </div>

              <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white to-amber-50/70 p-4 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700/80">
                  Stok Menipis (&le; 5)
                </p>
                <p className="mt-1.5 text-2xl font-bold text-rose-600">
                  {dashboard.jumlah_stok_menipis}
                </p>
                <p className="text-[11px] text-slate-500">Perlu restock segera</p>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Peringatan Stok Menipis</h3>
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                  {dashboard.produk_stok_menipis.length} item
                </span>
              </div>
              {dashboard.produk_stok_menipis.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-sky-50/70 p-4 text-sm font-medium text-sky-800">
                  Semua stok produk aman.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {dashboard.produk_stok_menipis.map((item) => {
                    const pct = Math.min(100, Math.max(8, Math.round((item.stok / 10) * 100)));
                    return (
                      <li
                        key={item.id_produk}
                        className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-sm"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-slate-800">{item.nama_produk}</p>
                            <p className="font-mono text-xs text-slate-400">{item.kode_produk}</p>
                          </div>
                          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                            Sisa {item.stok} {item.satuan}
                          </span>
                        </div>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500"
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
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Transaksi Terbaru</h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  Riwayat Live
                </span>
              </div>
              {dashboard.transaksi_terbaru.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada transaksi tercatat.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {dashboard.transaksi_terbaru.map((trx) => (
                    <li
                      key={trx.id_transaksi}
                      className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">{trx.kode_transaksi}</p>
                        <div className="mt-1 flex items-center gap-1.5 text-xs">
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                            {trx.metode_bayar}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 font-semibold ${
                              trx.status === 'dibatalkan'
                                ? 'bg-rose-50 text-rose-600'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            {trx.status}
                          </span>
                        </div>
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
