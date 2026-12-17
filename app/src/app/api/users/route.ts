import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * @brief lists users with optional search, online status filter, and pagination
 * @param request incoming NextRequest with query parameters
 * @return paginated user list response
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const online = searchParams.get('online');
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '20', 10), 1), 100);
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1);
    const skip = (page - 1) * limit;

    const where: any = {};

    if (search) {
      where.username = { contains: search, mode: 'insensitive' };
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

    return NextResponse.json({
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('[API /api/users] Failed to fetch users:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}
