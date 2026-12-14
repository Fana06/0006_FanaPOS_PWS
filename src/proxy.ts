import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getGatewayConfig, isPublicGatewayRoute } from '@/lib/gateway/config';
import { extractBearerToken, verifyAccessToken } from '@/lib/gateway/jwt';
import { checkRateLimit } from '@/lib/gateway/rate-limiter';

function resolveClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip') || '127.0.0.1';
}

function applyGatewayHeaders(
  response: NextResponse,
  rateInfo: { limit: number; remaining: number; resetAt: number }
) {
  response.headers.set('X-Gateway', '0006-FanaPOS-PWS-Proxy');
  response.headers.set('X-RateLimit-Limit', String(rateInfo.limit));
  response.headers.set('X-RateLimit-Remaining', String(rateInfo.remaining));
  response.headers.set(
    'X-RateLimit-Reset',
    String(Math.floor(rateInfo.resetAt / 1000))
  );
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (request.method === 'OPTIONS') {
    return new NextResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  const config = getGatewayConfig();
  const clientIp = resolveClientIp(request);
  const bucketKey = pathname.startsWith('/api/chat')
    ? `chat:${clientIp}`
    : `api:${clientIp}`;

  const rateLimit = checkRateLimit(bucketKey, {
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
  });

  if (!rateLimit.allowed) {
    const blocked = NextResponse.json(
      {
        success: false,
        message: 'Terlalu banyak permintaan ke gateway. Coba lagi sebentar.',
        retry_after_seconds: rateLimit.retryAfterSeconds,
      },
      { status: 429 }
    );
    blocked.headers.set('Retry-After', String(rateLimit.retryAfterSeconds));
    return applyGatewayHeaders(blocked, rateLimit);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-gateway-forwarded', '0006-FanaPOS-PWS-Proxy');

  if (!isPublicGatewayRoute(pathname)) {
    const token = extractBearerToken(request.headers.get('authorization'));
    if (!token) {
      return applyGatewayHeaders(
        NextResponse.json(
          {
            success: false,
            message: 'Gateway: Header Authorization Bearer token wajib disertakan',
          },
          { status: 401 }
        ),
        rateLimit
      );
    }

    const verification = verifyAccessToken(token, config.jwtAccessSecret);
    if (!verification.valid || !verification.payload) {
      return applyGatewayHeaders(
        NextResponse.json(
          {
            success: false,
            message: `Gateway: ${verification.reason || 'Token tidak valid'}`,
          },
          { status: 401 }
        ),
        rateLimit
      );
    }

    requestHeaders.set('x-gateway-user-id', String(verification.payload.id_user));
    requestHeaders.set('x-gateway-user-email', verification.payload.email || '');
    requestHeaders.set('x-gateway-user-role', verification.payload.role);
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  return applyGatewayHeaders(response, rateLimit);
}

export const config = {
  matcher: ['/api/:path*'],
};
