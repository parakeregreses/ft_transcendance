import type { NextRequest } from 'next/server';

const VALID_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

/**
 * @brief resolves the external origin for the incoming request behind nginx
 * @details ignores untrusted x-forwarded-host and validates host and protocol before constructing a url
 * @param request incoming request
 * @return origin string without trailing slash (e.g. https://localhost:8443)
 */
export function getRequestOrigin(request: NextRequest): string {
  const rawProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const proto =
    rawProto === 'http' || rawProto === 'https'
      ? rawProto
      : request.nextUrl.protocol === 'http:'
        ? 'http'
        : 'https';

  const host = request.headers.get('host')?.trim();
  if (host && VALID_HOST_REGEX.test(host)) {
    try {
      const parsed = new URL(`${proto}://${host}`);
      return parsed.origin;
    } catch {
      // fall through to configured origin
    }
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through to nextUrl origin
    }
  }

  return request.nextUrl.origin;
}

/**
 * @brief resolves the trusted public app origin from env or validated proxy headers
 * @param request incoming request
 * @return origin string without trailing slash
 */
export function getAppOrigin(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through to request origin
    }
  }
  return getRequestOrigin(request);
}

/**
 * @brief checks whether the incoming request arrived over https directly or behind nginx
 * @param request incoming request
 * @return true when cookies should carry the Secure attribute
 */
export function isSecureRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto === 'https') return true;
  if (forwardedProto === 'http') return false;
  return request.nextUrl.protocol === 'https:';
}
