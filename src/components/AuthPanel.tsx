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
    <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
      <div className="flex flex-col justify-between bg-[#1e293b] p-8 text-white lg:col-span-5 lg:p-10">
        <div>
          <div className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-sky-300">
            <span className="h-2 w-2 rounded-full bg-[#38bdf8]" />
            FanaPOS Web Service + AI
          </div>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-white">
            Aplikasi Kasir &amp; Manajemen Toko UMKM
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Kelola katalog produk, transaksi kasir multi-item, catatan keuangan, dan asisten AI OpenRouter dalam satu aplikasi POS berbasis web.
          </p>
        </div>

        <div className="mt-8 space-y-3">
          <div className="rounded-xl border border-slate-700 bg-slate-800/80 p-3.5">
            <p className="text-xs font-semibold text-sky-300">API Gateway &amp; RBAC</p>
            <p className="mt-0.5 text-xs text-slate-300">
              Validasi Bearer JWT HMAC-SHA256, rate limiting, dan pemisahan hak akses Pemilik UMKM vs Kasir.
            </p>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-800/80 p-3.5">
            <p className="text-xs font-semibold text-sky-300">PostgreSQL Cloud &amp; AI</p>
            <p className="mt-0.5 text-xs text-slate-300">
              Sinkronisasi real-time Supabase PostgreSQL serta insight penjualan dari OpenRouter.ai.
            </p>
          </div>
        </div>
      </div>

      <div className="p-7 sm:p-10 lg:col-span-7">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'login' ? 'Masuk ke FanaPOS' : 'Daftar Akun UMKM'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Seluruh request melewati Next.js Proxy Gateway menuju REST API FanaPOS.
            </p>
          </div>
          <Link
            href="/api-docs"
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
          >
            Swagger UI
          </Link>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'login'
                ? 'bg-white text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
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
                ? 'bg-white text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {info && (
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    placeholder="Contoh: Aquilla Faza"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nama Usaha
                  </label>
                  <input
                    type="text"
                    required
                    value={namaUsaha}
                    onChange={(e) => setNamaUsaha(e.target.value)}
                    placeholder="Contoh: Warung Fana"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Peran (RBAC)
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'Pemilik UMKM' | 'Kasir')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600"
                >
                  <option value="Pemilik UMKM">Pemilik UMKM (Full Akses)</option>
                  <option value="Kasir">Kasir (Katalog &amp; Transaksi)</option>
                </select>
              </div>

              {role === 'Kasir' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Email Pemilik UMKM (Opsional, untuk sinkron katalog)
                  </label>
                  <input
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="owner@fanapos.local"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600"
                  />
                </div>
              )}
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@fanapos.local"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#2563eb] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1d4ed8] disabled:opacity-50"
          >
            {loading ? 'Memproses...' : mode === 'login' ? 'Masuk Sekarang' : 'Buat Akun'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Akun Demo Seed (Uji RBAC)
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemo('owner@fanapos.local')}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              Demo Pemilik UMKM
            </button>
            <button
              type="button"
              onClick={() => fillDemo('kasir@fanapos.local')}
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              Demo Kasir (RBAC)
            </button>
            <Link
              href="/api-docs"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Buka Swagger (/api-docs)
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
