import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { censorProfanities } from '@/lib/validation';

export interface ConversationItem {
  user: {
    id: number;
    username: string;
    avatarUrl: string | null;
    isOnline: boolean;
    lastSeenAt: Date | null;
  };
  lastMessage: {
    id: number;
    content: string;
    senderId: number;
    receiverId: number;
    isRead: boolean;
    createdAt: Date;
  };
  unreadCount: number;
}

/**
 * @brief retrieves direct message conversations for the authenticated user
 * @param request incoming NextRequest with optional limit parameter
 * @return json list of conversations with last message, unread count and user details
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10), 1), 100);

    // fetch all messages involving the current user ordered newest first
    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: session.userId },
          { receiverId: session.userId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        content: true,
        isRead: true,
        createdAt: true,
        senderId: true,
        receiverId: true,
        sender: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
            isOnline: true,
            lastSeenAt: true,
          },
        },
        receiver: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
            isOnline: true,
            lastSeenAt: true,
          },
        },
      },
    });

    // aggregate unique conversations and compute unread counts
    const conversationsMap = new Map<number, ConversationItem>();

    for (const msg of messages) {
      const isSender = msg.senderId === session.userId;
      const otherUser = isSender ? msg.receiver : msg.sender;
      const otherUserId = otherUser.id;

      if (!conversationsMap.has(otherUserId)) {
        conversationsMap.set(otherUserId, {
          user: otherUser,
          lastMessage: {
            id: msg.id,
            content: censorProfanities(msg.content),
            senderId: msg.senderId,
            receiverId: msg.receiverId,
            isRead: msg.isRead,
            createdAt: msg.createdAt,
          },
          unreadCount: !msg.isRead && msg.receiverId === session.userId ? 1 : 0,
        });
      } else {
        // conversation already exists, count additional unread messages addressed to current user
        if (!msg.isRead && msg.receiverId === session.userId) {
          const item = conversationsMap.get(otherUserId)!;
          item.unreadCount += 1;
        }
      }
    }

    const conversations = Array.from(conversationsMap.values()).slice(0, limit);
    const totalUnread = conversations.reduce((acc, item) => acc + item.unreadCount, 0);

    return NextResponse.json({
      total: conversations.length,
      totalUnread,
      conversations,
    });
  } catch (error: any) {
    console.error('[API /api/messages/conversations GET] error:', error);
    return NextResponse.json(
      { error: 'failed to fetch conversations', details: error?.message },
      { status: 500 }
    );
  }
}

