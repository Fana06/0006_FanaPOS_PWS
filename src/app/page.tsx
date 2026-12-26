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

type TabKey = 'dashboard' | 'produk' | 'kasir' | 'keuangan' | 'laporan';

const TABS: Array<{ key: TabKey; label: string; icon: ReactNode }> = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
      </svg>
    ),
  },
  {
    key: 'produk',
    label: 'Produk & Stok',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
      </svg>
    ),
  },
  {
    key: 'kasir',
    label: 'Kasir / Transaksi',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
      </svg>
    ),
  },
  {
    key: 'keuangan',
    label: 'Keuangan',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
  },
  {
    key: 'laporan',
    label: 'Laporan Penjualan',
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

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 font-bold text-white shadow-md shadow-emerald-600/20">
              {initials || 'FP'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  {session.user.nama_usaha}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    session.user.role === 'Pemilik UMKM'
                      ? 'bg-emerald-100/80 text-emerald-800'
                      : 'bg-amber-100/80 text-amber-800'
                  }`}
                >
                  {session.user.role}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {session.user.nama_lengkap} ({session.user.email}) &bull; FanaPOS Gateway UCP 2
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/api-docs"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              Swagger UI (/api-docs)
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Logout
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.key
                  ? 'bg-gradient-to-r from-slate-900 to-emerald-950 text-white shadow-sm'
                  : 'bg-slate-100/80 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-24">
        {activeTab === 'dashboard' && (
          <DashboardOverview session={session} onSessionUpdate={setSession} />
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

      <AiChatbot session={session} onSessionUpdate={setSession} />
    </div>
  );
}
