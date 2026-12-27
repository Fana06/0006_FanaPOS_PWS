import { NextRequest } from 'next/server';
import { POST as chatPost } from '@/app/api/chat/route';
import { GET as healthGet } from '@/app/api/gateway/health/route';
import { GET as openApiGet } from '@/app/api/openapi.json/route';
import { GET as proxyGet, POST as proxyPost } from '@/app/api/pos/[...path]/route';
import { refreshSessionOnce } from '@/lib/client/api';

describe('Next.js Gateway Route Handlers Unit Tests', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('GET /api/openapi.json returns valid OpenAPI 3.0.3 schema with Bearer auth', async () => {
    const res = openApiGet();
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.openapi).toBe('3.0.3');
    expect(json.components.securitySchemes.bearerAuth).toBeDefined();
    expect(json.components.schemas.ErrorResponse).toBeDefined();
    expect(json.paths['/api/pos/auth/logout']).toBeDefined();
    expect(json.paths['/api/pos/kategori/{id}']).toBeDefined();
    expect(json.paths['/api/pos/produk/{id}/stok']).toBeDefined();
    expect(json.paths['/api/pos/transaksi/{id}']).toBeDefined();
    expect(json.paths['/api/pos/keuangan/{id}']).toBeDefined();
    expect(json.paths['/api/pos/laporan/penjualan']).toBeDefined();
    expect(json.paths['/api/chat']).toBeDefined();
  });

  it('GET /api/gateway/health returns 200 when backend is reachable and 502 when down', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { status: 'ok', database: { connected: true } },
      }),
    }) as unknown as typeof fetch;

    const okRes = await healthGet();
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.data.backend.database.connected).toBe(true);

    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED')) as unknown as typeof fetch;
    const downRes = await healthGet();
    expect(downRes.status).toBe(502);
    const downBody = await downRes.json();
    expect(downBody.success).toBe(false);
  });

  it('catch-all /api/pos/[...path] forwards query/headers/body and handles 502 gracefully', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      status: 201,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () => JSON.stringify({ success: true, data: { id_kategori: 1 } }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const postReq = new NextRequest('http://localhost:3000/api/pos/kategori?search=kopi', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test-token',
        'x-gateway-user-id': '7',
        'x-gateway-user-role': 'Pemilik UMKM',
      },
      body: JSON.stringify({ nama_kategori: 'Kopi' }),
    });

    const postRes = await proxyPost(postReq, {
      params: Promise.resolve({ path: ['kategori'] }),
    });
    expect(postRes.status).toBe(201);
    expect(postRes.headers.get('X-Upstream-Service')).toBe('0006_API_FanaPOS');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:3001/api/kategori?search=kopi',
      expect.objectContaining({ method: 'POST' })
    );

    global.fetch = jest.fn().mockRejectedValue(new Error('Network timeout')) as unknown as typeof fetch;
    const getReq = new NextRequest('http://localhost:3000/api/pos/produk', {
      method: 'GET',
    });
    const errRes = await proxyGet(getReq, {
      params: Promise.resolve({ path: ['produk'] }),
    });
    expect(errRes.status).toBe(502);
  });

  it('POST /api/chat validates JSON, messages array (400), and missing API key (500)', async () => {
    const malformedReq = new NextRequest('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    const malformedRes = await chatPost(malformedReq);
    expect(malformedRes.status).toBe(400);

    const invalidItemReq = new NextRequest('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: '   ' }] }),
    });
    const invalidItemRes = await chatPost(invalidItemReq);
    expect(invalidItemRes.status).toBe(400);

    const badReq = new NextRequest('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [] }),
    });
    const badRes = await chatPost(badReq);
    expect(badRes.status).toBe(400);

    const prevKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    const noKeyReq = new NextRequest('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Halo' }] }),
    });
    const noKeyRes = await chatPost(noKeyReq);
    expect(noKeyRes.status).toBe(500);

    if (prevKey) {
      process.env.OPENROUTER_API_KEY = prevKey;
    }
  });

  it('POST /api/chat streams SSE chunks cleanly when OpenRouter responds OK', async () => {
    const prevKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = 'test-openrouter-key';

    const encoder = new TextEncoder();
    const sseBody = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'data: {"choices":[{"delta":{"content":"Halo UMKM!"}}]}\n\ndata: [DONE]\n\n'
          )
        );
        controller.close();
      },
    });

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: sseBody,
    }) as unknown as typeof fetch;

    const okReq = new NextRequest('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Halo' }] }),
    });
    const okRes = await chatPost(okReq);
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('Content-Type')).toContain('text/event-stream');

    const text = await okRes.text();
    expect(text).toContain('Halo UMKM!');
    expect(text).toContain('data: [DONE]');

    if (prevKey) {
      process.env.OPENROUTER_API_KEY = prevKey;
    } else {
      delete process.env.OPENROUTER_API_KEY;
    }
  });

  it('refreshSessionOnce deduplicates concurrent token refresh requests', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          user: {
            id_user: 1,
            nama_lengkap: 'Owner',
            nama_usaha: 'FanaPOS',
            email: 'owner@fanapos.local',
            role: 'Pemilik UMKM',
          },
          access_token: 'new-access',
          refresh_token: 'new-refresh',
        },
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const staleSession = {
      user: {
        id_user: 1,
        nama_lengkap: 'Owner',
        nama_usaha: 'FanaPOS',
        email: 'owner@fanapos.local',
        role: 'Pemilik UMKM',
      },
      access_token: 'old-access',
      refresh_token: 'shared-refresh-token',
    };

    const [first, second] = await Promise.all([
      refreshSessionOnce(staleSession),
      refreshSessionOnce(staleSession),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first?.access_token).toBe('new-access');
    expect(second?.access_token).toBe('new-access');
  });
});
