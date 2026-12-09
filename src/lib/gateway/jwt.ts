import crypto from 'node:crypto';

export interface AccessTokenPayload {
  id_user: number;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

export interface JwtVerifyResult {
  valid: boolean;
  payload?: AccessTokenPayload;
  reason?: string;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLength), 'base64');
}

function base64UrlEncode(input: Buffer): string {
  return input
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function verifyAccessToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): JwtVerifyResult {
  if (!secret) {
    return { valid: false, reason: 'JWT secret belum dikonfigurasi pada gateway' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { valid: false, reason: 'Format access token tidak valid' };
  }

  const [headerPart, payloadPart, signaturePart] = parts;

  try {
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', secret).update(`${headerPart}.${payloadPart}`).digest()
    );

    const actualBuf = Buffer.from(signaturePart);
    const expectedBuf = Buffer.from(expectedSig);

    if (
      actualBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(actualBuf, expectedBuf)
    ) {
      return { valid: false, reason: 'Signature access token tidak valid' };
    }

    const decoded = JSON.parse(
      base64UrlDecode(payloadPart).toString('utf8')
    ) as AccessTokenPayload;

    if (typeof decoded.exp === 'number' && decoded.exp <= nowSeconds) {
      return { valid: false, reason: 'Access token telah kedaluwarsa' };
    }

    if (!decoded.id_user || !decoded.role) {
      return { valid: false, reason: 'Payload access token tidak lengkap' };
    }

    return { valid: true, payload: decoded };
  } catch {
    return { valid: false, reason: 'Access token tidak dapat diproses' };
  }
}
