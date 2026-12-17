import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isInternalRequest } from '@/lib/internalAuth';

/**
 * @brief updates online presence and last seen timestamp for a user (internal ws-server only)
 * @param request incoming NextRequest with userId and isOnline
 * @return json response indicating success or error
 */
export async function POST(request: NextRequest) {
  try {
    if (!isInternalRequest(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
    }

    const { userId, isOnline } = body;
    const rawUserId = String(userId ?? '');
    const parsedUserId = /^\d+$/.test(rawUserId) ? Number(rawUserId) : NaN;

    if (!Number.isSafeInteger(parsedUserId) || parsedUserId < 1 || parsedUserId > 2147483647) {
      return NextResponse.json({ error: 'valid userId required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: parsedUserId },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'user not found' }, { status: 404 });
    }

    const now = new Date();
    await prisma.user.update({
      where: { id: parsedUserId },
      data: {
        isOnline: Boolean(isOnline),
        lastSeenAt: now,
      },
    });

    return NextResponse.json({
      success: true,
      userId: parsedUserId,
      isOnline: Boolean(isOnline),
      lastSeenAt: now,
    });
  } catch (error: any) {
    console.error('[API /api/users/status POST] error:', error);
    return NextResponse.json(
      { error: 'failed to update status' },
      { status: 500 }
    );
  }
}

