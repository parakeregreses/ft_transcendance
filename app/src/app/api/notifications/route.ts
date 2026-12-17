import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

/**
 * @brief returns recent notifications and unread count for the current user
 * @param request incoming NextRequest
 * @return json response with notifications array and unreadCount
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
      }),
      prisma.notification.count({
        where: {
          userId: session.userId,
          isRead: false,
        },
      }),
    ]);

    return NextResponse.json({
      notifications,
      unreadCount,
    });
  } catch (error: any) {
    console.error('[API /api/notifications GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch notifications', details: error?.message },
      { status: 500 }
    );
  }
}

/**
 * @brief marks notifications as read for the current user
 * @param request incoming NextRequest with optional notificationId
 * @return json response confirming update
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const notificationId = body?.notificationId ? parseInt(String(body.notificationId), 10) : null;

    if (notificationId && !isNaN(notificationId)) {
      await prisma.notification.updateMany({
        where: {
          id: notificationId,
          userId: session.userId,
        },
        data: { isRead: true },
      });
    } else {
      await prisma.notification.updateMany({
        where: {
          userId: session.userId,
          isRead: false,
        },
        data: { isRead: true },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[API /api/notifications PATCH] Error:', error);
    return NextResponse.json(
      { error: 'Failed to mark notifications as read', details: error?.message },
      { status: 500 }
    );
  }
}

