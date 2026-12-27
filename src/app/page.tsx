'use client';

import Link from 'next/link';
import { ReactNode, useState, useSyncExternalStore } from 'react';
import { AiChatbot } from '@/components/AiChatbot';
import { AuthPanel } from '@/components/AuthPanel';
import { DashboardOverview } from '@/components/DashboardOverview';
import { FinanceManager } from '@/components/FinanceManager';
import { PosCashier } from '@/components/PosCashier';
import { ProductCatalog } from '@/components/ProductCatalog';
import { SalesReport } from '@/components/SalesReport';
import { apiFetch, AuthSession, loadSession, saveSession } from '@/lib/client/api';

export type TabKey = 'dashboard' | 'produk' | 'kasir' | 'keuangan' | 'laporan';

const TABS: Array<{
  key: TabKey;
  label: string;
  subtitle: string;
  accent: string;
  icon: ReactNode;
}> = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    subtitle: 'Ringkasan performa & gateway',
    accent: 'from-indigo-600 to-blue-600',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
      </svg>
    ),
  },
  {
    key: 'kasir',
    label: 'Kasir / Transaksi',
    subtitle: 'Terminal POS visual & struk',
    accent: 'from-blue-600 to-sky-500',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
      </svg>
    ),
  },
  {
    key: 'produk',
    label: 'Produk & Stok',
    subtitle: 'Katalog, kategori & restock',
    accent: 'from-amber-500 to-orange-500',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
      </svg>
    ),
  },
  {
    key: 'keuangan',
    label: 'Keuangan',
    subtitle: 'Arus kas masuk & keluar',
    accent: 'from-violet-600 to-purple-500',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
  },
  {
    key: 'laporan',
    label: 'Laporan Penjualan',
    subtitle: 'Grafik harian & produk terlaris',
    accent: 'from-rose-500 to-pink-500',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
      </svg>
    ),
  },
];

const emptySubscribe = () => () => {};

export default function HomePage() {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  async function handleLogout() {
    if (session?.refresh_token) {
      await apiFetch('/api/pos/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });
    }
    saveSession(null);
    setSession(null);
    setActiveTab('dashboard');
  }

  if (!hydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-sm text-slate-500">
        Memuat aplikasi FanaPOS Web Service...
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <AuthPanel
          onSuccess={(next) => {
            setSession(next);
            setActiveTab('dashboard');
          }}
        />
      </main>
    );
  }

  const initials = session.user.nama_lengkap
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const currentTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-200/80 lg:bg-white/95 lg:p-5 lg:backdrop-blur-md">
        <div>
          <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 p-4 text-white shadow-md">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/25 font-bold text-indigo-200 ring-1 ring-indigo-400/40">
              {initials || 'FP'}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight">
                {session.user.nama_usaha}
              </h1>
              <span className="mt-1 inline-block rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                {session.user.role}
              </span>
            </div>
          </div>

          <p className="mt-6 mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Menu Operasional
          </p>
          <nav className="space-y-1.5">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition ${
                    active
                      ? 'bg-indigo-50 text-indigo-950 ring-1 ring-indigo-200 shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      active
                        ? `bg-gradient-to-br ${tab.accent} text-white shadow-xs`
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{tab.label}</p>
                    <p
                      className={`truncate text-[11px] ${
                        active ? 'text-indigo-700/80' : 'text-slate-400'
                      }`}
                    >
                      {tab.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-slate-200/80 pt-4">
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="truncate text-xs font-semibold text-slate-800">
              {session.user.nama_lengkap}
            </p>
            <p className="truncate text-[11px] text-slate-500">{session.user.email}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/api-docs"
              className="flex items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              Swagger UI
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile/Tablet Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-xs font-bold text-white">
                {initials || 'FP'}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-slate-900">
                  {session.user.nama_usaha}
                </h1>
                <p className="truncate text-[11px] text-slate-500">
                  {session.user.role} &bull; {session.user.nama_lengkap}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href="/api-docs"
                className="rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700"
              >
                Swagger
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                Logout
              </button>
            </div>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-4 pb-3">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab.key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </header>

        {/* Desktop Sub-header strip */}
        <div className="hidden border-b border-slate-200/70 bg-white/75 px-8 py-4 backdrop-blur-xs lg:flex lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {currentTabMeta.label}
            </h2>
            <p className="text-xs text-slate-500">{currentTabMeta.subtitle}</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              FanaPOS Gateway UCP 2
            </span>
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 lg:px-8">
          {activeTab === 'dashboard' && (
            <DashboardOverview
              session={session}
              onSessionUpdate={setSession}
              onNavigateTab={setActiveTab}
            />
          )}
          {activeTab === 'produk' && (
            <ProductCatalog session={session} onSessionUpdate={setSession} />
          )}
          {activeTab === 'kasir' && (
            <PosCashier session={session} onSessionUpdate={setSession} />
          )}
          {activeTab === 'keuangan' && (
            <FinanceManager session={session} onSessionUpdate={setSession} />
          )}
          {activeTab === 'laporan' && (
            <SalesReport session={session} onSessionUpdate={setSession} />
          )}
        </main>
      </div>

      <AiChatbot
        session={session}
        activeTab={activeTab}
        onSessionUpdate={setSession}
      />
    </div>
  );
}
