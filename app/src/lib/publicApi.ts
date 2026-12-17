import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import type { Role } from '@prisma/client';

export const API_KEY_PREFIX = 'ft_live_';
export const DEFAULT_RATE_LIMIT_MAX = parseInt(process.env.PUBLIC_API_RATE_LIMIT || '60', 10);
export const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute window

interface RateLimitBucket {
  count: number;
  resetAt: number; // timestamp in ms
}

// keep rate limit map across reloads in dev
const globalForRateLimit = globalThis as unknown as {
  publicApiRateLimiter?: Map<string, RateLimitBucket>;
};

const rateLimitStore =
  globalForRateLimit.publicApiRateLimiter ?? new Map<string, RateLimitBucket>();

if (process.env.NODE_ENV !== 'production') {
  globalForRateLimit.publicApiRateLimiter = rateLimitStore;
}

export interface RateLimitStatus {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetEpochSeconds: number;
  retryAfterSeconds: number;
}

export interface PublicApiAuthSuccess {
  ok: true;
  apiKey: {
    id: number;
    key: string;
    name: string;
  };
  user: {
    id: number;
    username: string;
    email: string;
    role: Role;
  };
  rateLimitHeaders: Record<string, string>;
}

export interface PublicApiAuthFailure {
  ok: false;
  response: NextResponse;
}

export type PublicApiAuthResult = PublicApiAuthSuccess | PublicApiAuthFailure;

/** @brief generates a random api key prefixed with ft_live_ */
export function generateApiKey(): string {
  return `${API_KEY_PREFIX}${crypto.randomBytes(20).toString('hex')}`;
}

/** @brief increments the request counter for an api key in a 60-second window */
export function checkRateLimit(
  keyIdentifier: string,
  maxRequests: number = DEFAULT_RATE_LIMIT_MAX
): RateLimitStatus {
  const now = Date.now();
  let bucket = rateLimitStore.get(keyIdentifier);

  if (!bucket || now >= bucket.resetAt) {
    bucket = {
      count: 0,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    };
  }

  bucket.count += 1;
  rateLimitStore.set(keyIdentifier, bucket);

  const allowed = bucket.count <= maxRequests;
  const remaining = Math.max(maxRequests - bucket.count, 0);
  const resetEpochSeconds = Math.ceil(bucket.resetAt / 1000);
  const retryAfterSeconds = Math.max(Math.ceil((bucket.resetAt - now) / 1000), 1);

  return {
    allowed,
    limit: maxRequests,
    remaining,
    resetEpochSeconds,
    retryAfterSeconds,
  };
}

/** @brief builds rate limit response headers */
export function buildRateLimitHeaders(status: RateLimitStatus): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(status.limit),
    'X-RateLimit-Remaining': String(status.remaining),
    'X-RateLimit-Reset': String(status.resetEpochSeconds),
  };

  if (!status.allowed) {
    headers['Retry-After'] = String(status.retryAfterSeconds);
  }

  return headers;
}

/** @brief extracts the api key from headers, query param, or bearer token */
export function extractApiKey(request: NextRequest): string | null {
  const headerKey = request.headers.get('x-api-key')?.trim();
  if (headerKey) return headerKey;

  const queryKey = request.nextUrl.searchParams.get('api_key')?.trim();
  if (queryKey) return queryKey;

  const authHeader = request.headers.get('authorization')?.trim();
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (token.startsWith(API_KEY_PREFIX)) {
      return token;
    }
  }

  return null;
}

/**
 * @brief verifies api key from request and checks rate limits
 * @param request incoming request
 * @return success with user and api key data, or failure response
 */
export async function authenticatePublicApi(
  request: NextRequest
): Promise<PublicApiAuthResult> {
  const rawKey = extractApiKey(request);

  if (!rawKey) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'Unauthorized: Missing API key. Provide your key via the X-API-Key header or ?api_key= query parameter.',
        },
        { status: 401 }
      ),
    };
  }

  const apiKeyRecord = await prisma.apiKey.findUnique({
    where: { key: rawKey },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
        },
      },
    },
  });

  if (!apiKeyRecord || !apiKeyRecord.user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized: Invalid or revoked API key' },
        { status: 401 }
      ),
    };
  }

  // check rate limit
  const rateStatus = checkRateLimit(apiKeyRecord.key);
  const rateLimitHeaders = buildRateLimitHeaders(rateStatus);

  if (!rateStatus.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'Too Many Requests: Rate limit of 60 requests per minute exceeded.',
          limit: rateStatus.limit,
          retryAfterSeconds: rateStatus.retryAfterSeconds,
        },
        {
          status: 429,
          headers: rateLimitHeaders,
        }
      ),
    };
  }

  // update last used timestamp
  await prisma.apiKey
    .update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    })
    .catch((err) => {
      console.error('[Public API] Failed to update lastUsedAt:', err);
    });

  return {
    ok: true,
    apiKey: {
      id: apiKeyRecord.id,
      key: apiKeyRecord.key,
      name: apiKeyRecord.name,
    },
    user: apiKeyRecord.user,
    rateLimitHeaders,
  };
}

/** @brief returns a json response with rate limit headers attached */
export function publicApiJson(
  data: unknown,
  rateLimitHeaders: Record<string, string>,
  status: number = 200
): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: rateLimitHeaders,
  });
}

