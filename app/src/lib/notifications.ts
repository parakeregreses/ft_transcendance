import prisma from '@/lib/prisma';
import { INTERNAL_SECRET_HEADER } from '@/lib/internalAuth';

const WS_SERVER_URL = process.env.WS_SERVER_URL || 'http://ws-server:3001';

export type NotificationType = 'FRIEND_REQUEST' | 'COMMENT' | 'LIKE' | 'ARTWORK_EDIT' | 'ARTWORK_DELETE';

interface CreateNotificationParams {
  userId: number;
  actorId?: number;
  type: NotificationType;
  message: string;
  link?: string;
}

/**
 * @brief saves a notification in the database and broadcasts it via ws-server
 * @param params target user, optional actor, notification type, text, and link
 * @return created notification record or null if skipped
 */
export async function createAndEmitNotification({
  userId,
  actorId,
  type,
  message,
  link,
}: CreateNotificationParams) {
  // do not notify a user about their own actions
  if (actorId && userId === actorId) {
    return null;
  }

  try {
    const notification = await prisma.notification.create({
      data: {
        userId,
        actorId: actorId ?? null,
        type,
        message,
        link: link ?? null,
      },
      include: {
        actor: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    // forward to ws-server for real-time socket delivery
    fetch(`${WS_SERVER_URL}/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [INTERNAL_SECRET_HEADER]: process.env.INTERNAL_API_SECRET || '',
      },
      body: JSON.stringify({
        userId,
        notification,
      }),
    }).catch((err) => {
      console.error('[notification ws broadcast error]:', err?.message || err);
    });

    return notification;
  } catch (error) {
    console.error('[createAndEmitNotification error]:', error);
    return null;
  }
}

