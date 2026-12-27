export interface UserProfile {
  id_user: number;
  nama_lengkap: string;
  nama_usaha: string;
  email: string;
  role: 'Pemilik UMKM' | 'Kasir' | string;
  created_at?: string;
}

export interface AuthSession {
  user: UserProfile;
  access_token: string;
  refresh_token: string;
}

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: Record<string, unknown>;
  errors?: Array<{ field?: string; message?: string }>;
}

const SESSION_KEY = 'fanapos_web_session';

export function loadSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function formatRupiah(value: number | string | undefined): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

let refreshInFlight: {
  token: string;
  promise: Promise<AuthSession | null>;
} | null = null;

export async function tryRefreshSession(current: AuthSession): Promise<AuthSession | null> {
  try {
    const res = await fetch('/api/pos/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: current.refresh_token }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiEnvelope<{
      user: UserProfile;
      access_token: string;
      refresh_token: string;
    }>;
    if (!json.success || !json.data) return null;

    const updated: AuthSession = {
      user: json.data.user,
      access_token: json.data.access_token,
      refresh_token: json.data.refresh_token,
    };
    saveSession(updated);
    return updated;
  } catch {
    return null;
  }
}

export async function refreshSessionOnce(current: AuthSession): Promise<AuthSession | null> {
  const latest = loadSession();
  if (
    latest &&
    latest.refresh_token &&
    latest.refresh_token !== current.refresh_token &&
    latest.access_token !== current.access_token
  ) {
    return latest;
  }

  if (refreshInFlight && refreshInFlight.token === current.refresh_token) {
    return refreshInFlight.promise;
  }

  const promise = tryRefreshSession(current).finally(() => {
    if (refreshInFlight?.promise === promise) {
      refreshInFlight = null;
    }
  });

  refreshInFlight = { token: current.refresh_token, promise };
  return promise;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  session?: AuthSession | null,
  onSessionUpdate?: (next: AuthSession | null) => void
): Promise<{ status: number; body: ApiEnvelope<T>; headers: Headers }> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (session?.access_token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${session.access_token}`);
  }

  let res = await fetch(path, { ...options, headers });

  if (res.status === 401 && session?.refresh_token && !path.includes('/auth/refresh')) {
    const refreshed = await refreshSessionOnce(session);
    if (refreshed) {
      onSessionUpdate?.(refreshed);
      headers.set('Authorization', `Bearer ${refreshed.access_token}`);
      res = await fetch(path, { ...options, headers });
    } else {
      saveSession(null);
      onSessionUpdate?.(null);
    }
  }

  let body: ApiEnvelope<T>;
  try {
    body = (await res.json()) as ApiEnvelope<T>;
  } catch {
    body = { success: false, message: `HTTP ${res.status}` };
  }

  return { status: res.status, body, headers: res.headers };
}
