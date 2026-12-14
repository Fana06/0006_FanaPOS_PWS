import { NextRequest, NextResponse } from 'next/server';
import { getGatewayConfig } from '@/lib/gateway/config';

const FORWARDED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

async function forwardToBackend(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const { fanaposApiBaseUrl } = getGatewayConfig();

  const targetPath = path.join('/');
  const queryString = request.nextUrl.search;
  const targetUrl = `${fanaposApiBaseUrl}/${targetPath}${queryString}`;

  const forwardHeaders = new Headers();
  const contentType = request.headers.get('content-type');
  const authorization = request.headers.get('authorization');

  if (contentType) forwardHeaders.set('Content-Type', contentType);
  if (authorization) forwardHeaders.set('Authorization', authorization);

  const gatewayUserId = request.headers.get('x-gateway-user-id');
  const gatewayUserRole = request.headers.get('x-gateway-user-role');
  if (gatewayUserId) forwardHeaders.set('X-Gateway-User-Id', gatewayUserId);
  if (gatewayUserRole) forwardHeaders.set('X-Gateway-User-Role', gatewayUserRole);
  forwardHeaders.set('X-Gateway-Forwarded', '0006-FanaPOS-PWS-Proxy');

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const body = hasBody ? await request.text() : undefined;

  try {
    const upstreamResponse = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      body: body && body.length > 0 ? body : undefined,
      cache: 'no-store',
    });

    const responseText = await upstreamResponse.text();
    const responseHeaders = new Headers();
    responseHeaders.set(
      'Content-Type',
      upstreamResponse.headers.get('content-type') || 'application/json'
    );
    responseHeaders.set('X-Upstream-Service', '0006_API_FanaPOS');

    return new NextResponse(responseText, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: 'Routing proxy gagal menghubungi backend FanaPOS',
        error: error instanceof Error ? error.message : 'Upstream error',
      },
      { status: 502 }
    );
  }
}

export const GET = forwardToBackend;
export const POST = forwardToBackend;
export const PUT = forwardToBackend;
export const PATCH = forwardToBackend;
export const DELETE = forwardToBackend;

export function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      Allow: FORWARDED_METHODS.join(', '),
    },
  });
}
