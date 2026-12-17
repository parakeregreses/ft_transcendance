import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticatePublicApi, publicApiJson } from '@/lib/publicApi';

/**
 * @brief lists users via public api with search and pagination
 * @param request incoming NextRequest with query parameters
 * @return paginated user list response
 */
export async function GET(request: NextRequest) {
  const auth = await authenticatePublicApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const online = searchParams.get('online');
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '20', 10), 1), 100);
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { username: { contains: search, mode: 'insensitive' } },
        { bio: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (online === 'true') {
      where.isOnline = true;
    } else if (online === 'false') {
      where.isOnline = false;
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          bio: true,
          role: true,
          isOnline: true,
          lastSeenAt: true,
          createdAt: true,
        },
        orderBy: { id: 'asc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return publicApiJson(
      {
        users,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
      auth.rateLimitHeaders,
      200
    );
  } catch (error) {
    console.error('[Public API /api/v1/users GET] Error:', error);
    return publicApiJson(
      { error: 'Failed to fetch users' },
      auth.rateLimitHeaders,
      500
    );
  }
}

