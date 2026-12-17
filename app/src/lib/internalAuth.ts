import crypto from 'crypto';
import type { NextRequest } from 'next/server';

export const INTERNAL_SECRET_HEADER = 'x-internal-secret';

/**
 * @brief checks whether an incoming request carries the shared internal api secret
 * @param request incoming request
 * @return true if the x-internal-secret header matches process.env.INTERNAL_API_SECRET
 */
export function isInternalRequest(request: NextRequest): boolean {
  const expected = process.env.INTERNAL_API_SECRET;
  const provided = request.headers.get(INTERNAL_SECRET_HEADER);

  if (!expected || !provided) {
    return false;
  }

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

