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
      {/* Matte Welcome Hero */}
      <section className="rounded-2xl bg-[#1c1b1a] p-6 text-white sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
              {todayFormatted}
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Halo, {session.user.nama_lengkap}
            </h2>
            <p className="mt-1 text-sm text-stone-300">
              Pantau performa <span className="font-semibold text-white">{session.user.nama_usaha}</span> atau langsung buka terminal kasir.
            </p>
          </div>

          {onNavigateTab && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('kasir')}
                className="rounded-xl bg-[#b85038] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#9e422c]"
              >
                + Buka Kasir Cepat
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('produk')}
                className="rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-xs font-semibold text-stone-200 transition hover:bg-stone-700"
              >
                Kelola Produk
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('keuangan')}
                className="rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-xs font-semibold text-stone-200 transition hover:bg-stone-700"
              >
                Catat Kas
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('laporan')}
                className="rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-xs font-semibold text-stone-200 transition hover:bg-stone-700"
              >
                Lihat Laporan
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Gateway Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold ${
              health?.backend?.database?.connected
                ? 'border-stone-300 bg-stone-100 text-stone-800'
                : 'border-[#e6d5b8] bg-[#f8f1e5] text-[#7d5118]'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[#3f624d]" />
            PostgreSQL: {health?.backend?.database?.connected ? 'Connected' : 'Checking'}
          </span>
          <span className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 font-medium text-stone-700">
            Upstream: {health?.gateway?.upstream_url || 'Local API'}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-[#eff2f5] px-3 py-1.5 font-semibold text-[#2c3e50]">
            <span>
              Rate Limit: {rateRem !== null && rateLimit ? `${rateRem}/${rateLimit} req` : '-'}
            </span>
            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-stone-300">
              <span
                className="block h-full rounded-full bg-[#2c3e50]"
                style={{ width: `${ratePercent}%` }}
              />
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void copyGatewayUrl()}
            className="rounded-xl border border-stone-300 bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-200"
          >
            {copiedGateway ? 'URL Tersalin ✓' : 'Salin Upstream URL'}
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-xl bg-[#1c1b1a] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
          >
            Muat Ulang
          </button>
        </div>
      </div>

      {rbacNotice && (
        <div className="rounded-2xl border border-[#e6d5b8] bg-[#f8f1e5] p-5 text-sm text-[#6b4414]">
          <p className="font-semibold">Demonstrasi Kontrol RBAC Aktif</p>
          <p className="mt-1">{rbacNotice}</p>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          Memuat data dashboard dari PostgreSQL melalui Gateway...
        </div>
      ) : dashboard ? (
        <>
          {/* Matte Bento KPI Grid */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-2xl bg-[#2c3e50] p-6 text-white lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Penjualan Hari Ini
              </p>
              <p className="mt-3 text-3xl font-bold tracking-tight">
                {formatRupiah(dashboard.penjualan_hari_ini)}
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
                <span>{dashboard.transaksi_hari_ini} transaksi selesai</span>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 lg:col-span-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                  Laba Bulan Ini
                </p>
                <p className="mt-2.5 text-2xl font-bold text-zinc-900">
                  {formatRupiah(dashboard.laba_bulan_ini)}
                </p>
              </div>
              <div className="mt-4 space-y-1.5 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Masuk: {formatRupiah(dashboard.pemasukan_bulan_ini)}</span>
                  <span>Keluar: {formatRupiah(dashboard.pengeluaran_bulan_ini)}</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className="bg-[#2c3e50]"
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
                  <div className="flex-1 bg-[#b85038]" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:col-span-3 lg:grid-cols-1">
              <div className="rounded-2xl border border-stone-200 bg-[#f9f8f4] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  Total Produk
                </p>
                <p className="mt-1.5 text-2xl font-bold text-zinc-900">
                  {dashboard.total_produk}
                </p>
                <p className="text-[11px] text-stone-500">SKU aktif PostgreSQL</p>
              </div>

              <div className="rounded-2xl border border-[#e6d5c8] bg-[#faf3ef] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8c4330]">
                  Stok Menipis (&le; 5)
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[#a6442c]">
                  {dashboard.jumlah_stok_menipis}
                </p>
                <p className="text-[11px] text-stone-500">Perlu restock segera</p>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-900">Peringatan Stok Menipis</h3>
                <span className="rounded-full bg-[#faf0ee] px-2.5 py-0.5 text-[11px] font-semibold text-[#9d4330]">
                  {dashboard.produk_stok_menipis.length} item
                </span>
              </div>
              {dashboard.produk_stok_menipis.length === 0 ? (
                <p className="mt-4 rounded-xl bg-stone-100 p-4 text-sm font-medium text-stone-700">
                  Semua stok produk aman.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {dashboard.produk_stok_menipis.map((item) => {
                    const pct = Math.min(100, Math.max(8, Math.round((item.stok / 10) * 100)));
                    return (
                      <li
                        key={item.id_produk}
                        className="rounded-xl border border-stone-200 bg-[#f9f8f4] p-3.5 text-sm"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-zinc-900">{item.nama_produk}</p>
                            <p className="font-mono text-xs text-stone-400">{item.kode_produk}</p>
                          </div>
                          <span className="rounded-full bg-[#f5e3db] px-3 py-1 text-xs font-bold text-[#943f2c]">
                            Sisa {item.stok} {item.satuan}
                          </span>
                        </div>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                          <div
                            className="h-full rounded-full bg-[#b85038]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-900">Transaksi Terbaru</h3>
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600">
                  Riwayat Live
                </span>
              </div>
              {dashboard.transaksi_terbaru.length === 0 ? (
                <p className="mt-4 rounded-xl bg-stone-50 p-4 text-sm text-stone-500">
                  Belum ada transaksi tercatat.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {dashboard.transaksi_terbaru.map((trx) => (
                    <li
                      key={trx.id_transaksi}
                      className="flex items-center justify-between rounded-xl border border-stone-200 bg-[#f9f8f4] px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-zinc-900">{trx.kode_transaksi}</p>
                        <div className="mt-1 flex items-center gap-1.5 text-xs">
                          <span className="rounded bg-stone-200 px-2 py-0.5 font-semibold text-stone-700">
                            {trx.metode_bayar}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 font-semibold ${
                              trx.status === 'dibatalkan'
                                ? 'bg-[#faf0ee] text-[#9d4330]'
                                : 'bg-[#eff2f5] text-[#2c3e50]'
                            }`}
                          >
                            {trx.status}
                          </span>
                        </div>
                      </div>
                      <span className="font-bold text-zinc-900">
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
