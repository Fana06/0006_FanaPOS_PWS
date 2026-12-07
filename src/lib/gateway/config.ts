export interface GatewayConfig {
  fanaposApiBaseUrl: string;
  jwtAccessSecret: string;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  openRouterApiKey: string;
  openRouterModel: string;
}

const PUBLIC_GATEWAY_PREFIXES = [
  '/api/openapi.json',
  '/api/gateway/health',
  '/api/pos/health',
  '/api/pos/auth/register',
  '/api/pos/auth/login',
  '/api/pos/auth/refresh',
  '/api/pos/auth/logout',
];

export function getGatewayConfig(): GatewayConfig {
  const rawBaseUrl =
    process.env.FANAPOS_API_BASE_URL || 'http://127.0.0.1:3001/api';

  return {
    fanaposApiBaseUrl: rawBaseUrl.replace(/\/+$/, ''),
    jwtAccessSecret:
      process.env.JWT_ACCESS_SECRET ||
      'fanapos_dev_access_secret_min_32_characters_local',
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
    rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 60),
    openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
    openRouterModel:
      process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-super-vl:free',
  };
}

export function isPublicGatewayRoute(pathname: string): boolean {
  return PUBLIC_GATEWAY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
