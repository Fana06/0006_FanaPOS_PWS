'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { apiFetch, AuthSession, saveSession, UserProfile } from '@/lib/client/api';

interface AuthPanelProps {
  onSuccess: (session: AuthSession) => void;
}

export function AuthPanel({ onSuccess }: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [namaUsaha, setNamaUsaha] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'Pemilik UMKM' | 'Kasir'>('Pemilik UMKM');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      if (mode === 'register') {
        const regPayload: Record<string, string> = {
          nama_lengkap: namaLengkap,
          nama_usaha: namaUsaha,
          email,
          password,
          role,
        };
        if (role === 'Kasir' && ownerEmail.trim()) {
          regPayload.owner_email = ownerEmail.trim();
        }

        const regRes = await apiFetch<UserProfile>('/api/pos/auth/register', {
          method: 'POST',
          body: JSON.stringify(regPayload),
        });

        if (!regRes.body.success) {
          setError(regRes.body.message || 'Registrasi gagal');
          return;
        }

        setInfo('Registrasi berhasil! Silakan login dengan akun baru Anda.');
        setMode('login');
        return;
      }

      const loginRes = await apiFetch<{
        user: UserProfile;
        access_token: string;
        refresh_token: string;
      }>('/api/pos/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      if (!loginRes.body.success || !loginRes.body.data) {
        setError(loginRes.body.message || 'Email atau password salah');
        return;
      }

      const session: AuthSession = {
        user: loginRes.body.data.user,
        access_token: loginRes.body.data.access_token,
        refresh_token: loginRes.body.data.refresh_token,
      };
      saveSession(session);
      onSuccess(session);
    } catch {
      setError('Gagal terhubung ke Gateway FanaPOS');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setMode('login');
    setEmail(demoEmail);
    setPassword('password123');
    setError(null);
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border border-stone-300 bg-white lg:grid-cols-12">
      <div className="flex flex-col justify-between bg-[#1c1b1a] p-8 text-stone-100 lg:col-span-5 lg:p-10">
        <div>
          <div className="inline-flex items-center gap-2 rounded-md border border-stone-700 bg-stone-800 px-3 py-1 text-xs font-medium text-stone-200">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c96a4b]" />
            FanaPOS Web Service + AI
          </div>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-white">
            Kasir Digital &amp; Analitik UMKM Modern
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-stone-400">
            Kelola katalog produk, transaksi kasir visual, arus keuangan, dan asisten bisnis berbasis AI OpenRouter dalam satu platform POS terintegrasi.
          </p>
        </div>

        <div className="mt-8 space-y-3">
          <div className="rounded-xl border border-stone-700/80 bg-stone-800/70 p-3.5">
            <p className="text-xs font-semibold text-stone-100">API Gateway &amp; RBAC</p>
            <p className="mt-0.5 text-xs text-stone-400">
              Validasi Bearer JWT HMAC-SHA256, rate limiting, dan pemisahan hak akses Pemilik UMKM vs Kasir.
            </p>
          </div>
          <div className="rounded-xl border border-stone-700/80 bg-stone-800/70 p-3.5">
            <p className="text-xs font-semibold text-stone-100">PostgreSQL Cloud &amp; AI</p>
            <p className="mt-0.5 text-xs text-stone-400">
              Sinkronisasi real-time Supabase PostgreSQL serta insight penjualan streaming dari OpenRouter.ai.
            </p>
          </div>
        </div>
      </div>

      <div className="p-7 sm:p-10 lg:col-span-7">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              {mode === 'login' ? 'Masuk ke FanaPOS' : 'Daftar Akun UMKM'}
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              Seluruh request melewati Next.js Proxy Gateway menuju REST API FanaPOS.
            </p>
          </div>
          <Link
            href="/api-docs"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-200"
          >
            Swagger UI
          </Link>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'login'
                ? 'bg-white text-zinc-900 ring-1 ring-stone-200'
                : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'register'
                ? 'bg-white text-zinc-900 ring-1 ring-stone-200'
                : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-[#e5c2bd] bg-[#faf0ee] px-4 py-3 text-sm font-medium text-[#8b3a2e]">
            {error}
          </div>
        )}

        {info && (
          <div className="mb-4 rounded-xl border border-stone-300 bg-stone-100 px-4 py-3 text-sm font-medium text-stone-800">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    placeholder="Contoh: Aquilla Faza"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/40 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Nama Usaha
                  </label>
                  <input
                    type="text"
                    required
                    value={namaUsaha}
                    onChange={(e) => setNamaUsaha(e.target.value)}
                    placeholder="Contoh: Warung Fana"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/40 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Peran (RBAC)
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'Pemilik UMKM' | 'Kasir')}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900"
                >
                  <option value="Pemilik UMKM">Pemilik UMKM (Full Akses)</option>
                  <option value="Kasir">Kasir (Katalog &amp; Transaksi)</option>
                </select>
              </div>

              {role === 'Kasir' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Email Pemilik UMKM (Opsional, untuk sinkron katalog)
                  </label>
                  <input
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="owner@fanapos.local"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/40 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white"
                  />
                </div>
              )}
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@fanapos.local"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/40 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/40 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#b85038] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#9e422c] disabled:opacity-50"
          >
            {loading ? 'Memproses...' : mode === 'login' ? 'Masuk Sekarang' : 'Buat Akun'}
          </button>
        </form>

        <div className="mt-6 border-t border-stone-200 pt-5">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-stone-400">
            Akun Demo Seed (Uji RBAC)
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemo('owner@fanapos.local')}
              className="rounded-lg border border-stone-300 bg-stone-100 px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-stone-200"
            >
              Demo Pemilik UMKM
            </button>
            <button
              type="button"
              onClick={() => fillDemo('kasir@fanapos.local')}
              className="rounded-lg border border-[#e6d5b8] bg-[#f8f1e5] px-3 py-2 text-xs font-semibold text-[#7d5118] transition hover:bg-[#f1e5d0]"
            >
              Demo Kasir (RBAC)
            </button>
            <Link
              href="/api-docs"
              className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100"
            >
              Buka Swagger (/api-docs)
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
