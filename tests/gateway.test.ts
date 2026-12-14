import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { isPublicGatewayRoute } from '@/lib/gateway/config';
import { extractBearerToken, verifyAccessToken } from '@/lib/gateway/jwt';
import { checkRateLimit, resetRateLimitStore } from '@/lib/gateway/rate-limiter';
import { proxy } from '@/proxy';

function createSignedJwt(
  payload: Record<string, unknown>,
  secret: string
): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
    'base64url'
  );
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

describe('Next.js Gateway Proxy, Rate Limiter, & JWT Validation', () => {
  const testSecret = 'fanapos_dev_access_secret_min_32_characters_local';

  beforeEach(() => {
    resetRateLimitStore();
    process.env.JWT_ACCESS_SECRET = testSecret;
    process.env.RATE_LIMIT_WINDOW_MS = '60000';
    process.env.RATE_LIMIT_MAX_REQUESTS = '5';
  });

  it('extractBearerToken parses valid Bearer header and ignores malformed headers', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(extractBearerToken('Basic xyz')).toBeNull();
    expect(extractBearerToken(null)).toBeNull();
  });

  it('verifyAccessToken validates signature and rejects expired or tampered tokens', () => {
    const now = 1_700_000_000;
    const validToken = createSignedJwt(
      { id_user: 1, email: 'owner@test.id', role: 'Pemilik UMKM', exp: now + 300 },
      testSecret
    );
    const expiredToken = createSignedJwt(
      { id_user: 1, email: 'owner@test.id', role: 'Pemilik UMKM', exp: now - 10 },
      testSecret
    );

    const ok = verifyAccessToken(validToken, testSecret, now);
    expect(ok.valid).toBe(true);
    expect(ok.payload?.role).toBe('Pemilik UMKM');

    const exp = verifyAccessToken(expiredToken, testSecret, now);
    expect(exp.valid).toBe(false);

    const tampered = verifyAccessToken(`${validToken}x`, testSecret, now);
    expect(tampered.valid).toBe(false);
  });

  it('checkRateLimit enforces maxRequests and resets after window expires', () => {
    const baseTime = 1_000_000;
    expect(checkRateLimit('ip:1', { windowMs: 1000, maxRequests: 2, now: baseTime }).allowed).toBe(true);
    expect(checkRateLimit('ip:1', { windowMs: 1000, maxRequests: 2, now: baseTime + 100 }).allowed).toBe(true);

    const third = checkRateLimit('ip:1', { windowMs: 1000, maxRequests: 2, now: baseTime + 200 });
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);

    const afterWindow = checkRateLimit('ip:1', {
      windowMs: 1000,
      maxRequests: 2,
      now: baseTime + 1500,
    });
    expect(afterWindow.allowed).toBe(true);
  });

  it('isPublicGatewayRoute identifies auth/health/openapi public endpoints accurately', () => {
    expect(isPublicGatewayRoute('/api/openapi.json')).toBe(true);
    expect(isPublicGatewayRoute('/api/pos/auth/login')).toBe(true);
    expect(isPublicGatewayRoute('/api/gateway/health')).toBe(true);
    expect(isPublicGatewayRoute('/api/pos/produk')).toBe(false);
    expect(isPublicGatewayRoute('/api/chat')).toBe(false);
  });

  it('proxy blocks protected endpoints without Authorization token (401)', async () => {
    const req = new NextRequest('http://localhost:3000/api/pos/produk', {
      method: 'GET',
      headers: { 'x-forwarded-for': '10.0.0.1' },
    });

    const res = proxy(req);
    expect(res.status).toBe(401);
    expect(res.headers.get('X-Gateway')).toBe('0006-FanaPOS-PWS-Proxy');

    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it('proxy forwards valid Bearer JWT and enforces 429 rate limiting', async () => {
    const token = createSignedJwt(
      {
        id_user: 5,
        email: 'owner@fanapos.local',
        role: 'Pemilik UMKM',
        exp: Math.floor(Date.now() / 1000) + 600,
      },
      testSecret
    );

    for (let i = 0; i < 5; i += 1) {
      const req = new NextRequest('http://localhost:3000/api/pos/produk', {
        method: 'GET',
        headers: {
          'x-forwarded-for': '10.0.0.2',
          Authorization: `Bearer ${token}`,
        },
      });
      const res = proxy(req);
      expect(res.status).toBe(200);
    }

    const blockedReq = new NextRequest('http://localhost:3000/api/pos/produk', {
      method: 'GET',
      headers: {
        'x-forwarded-for': '10.0.0.2',
        Authorization: `Bearer ${token}`,
      },
    });
    const blockedRes = proxy(blockedReq);
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get('Retry-After')).toBeTruthy();
  });
});
