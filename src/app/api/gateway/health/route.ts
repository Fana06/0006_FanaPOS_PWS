import { NextResponse } from 'next/server';
import { getGatewayConfig } from '@/lib/gateway/config';

export async function GET() {
  const { fanaposApiBaseUrl } = getGatewayConfig();
  const targetUrl = `${fanaposApiBaseUrl}/health`;

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: 'GET',
      cache: 'no-store',
    });
    const upstreamBody = await upstreamRes.json();

    return NextResponse.json(
      {
        success: upstreamRes.ok,
        message: 'Gateway dan layanan backend FanaPOS aktif',
        data: {
          gateway: {
            status: 'ok',
            upstream_url: fanaposApiBaseUrl,
            timestamp: new Date().toISOString(),
          },
          backend: upstreamBody.data || upstreamBody,
        },
      },
      { status: upstreamRes.ok ? 200 : upstreamRes.status }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: 'Gateway aktif, namun backend FanaPOS tidak dapat dijangkau',
        data: {
          gateway: {
            status: 'ok',
            upstream_url: fanaposApiBaseUrl,
            timestamp: new Date().toISOString(),
          },
          backend: {
            connected: false,
            error: error instanceof Error ? error.message : 'Connection refused',
          },
        },
      },
      { status: 502 }
    );
  }
}
