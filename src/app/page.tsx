'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { AiChatbot } from '@/components/AiChatbot';
import { AuthPanel } from '@/components/AuthPanel';
import { DashboardOverview } from '@/components/DashboardOverview';
import { FinanceManager } from '@/components/FinanceManager';
import { PosCashier } from '@/components/PosCashier';
import { ProductCatalog } from '@/components/ProductCatalog';
import { SalesReport } from '@/components/SalesReport';
import { apiFetch, AuthSession, loadSession, saveSession } from '@/lib/client/api';

type TabKey = 'dashboard' | 'produk' | 'kasir' | 'keuangan' | 'laporan' | 'chatbot';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'produk', label: 'Produk & Stok' },
  { key: 'kasir', label: 'Kasir / Transaksi' },
  { key: 'keuangan', label: 'Keuangan' },
  { key: 'laporan', label: 'Laporan Penjualan' },
  { key: 'chatbot', label: 'Chatbot AI' },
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

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                {session.user.nama_usaha}
              </h1>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                {session.user.role}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {session.user.nama_lengkap} ({session.user.email}) &bull; FanaPOS Gateway UCP 2
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/api-docs"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              Swagger UI (/api-docs)
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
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
              className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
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
        {activeTab === 'chatbot' && (
          <AiChatbot session={session} onSessionUpdate={setSession} />
        )}
      </main>
    </div>
  );
}
