import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { isInternalRequest } from '@/lib/internalAuth';
import { censorProfanities } from '@/lib/validation';

/**
 * @brief gets authenticated session if token exists
 * @param request incoming NextRequest
 * @return token payload or null
 */
async function getSession(request: NextRequest) {
  const token =
    request.cookies.get(AUTH_COOKIE_NAME)?.value ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (!token) return null;
  return verifyToken(token);
}

/**
 * @brief retrieves direct messages between users
 * @param request incoming NextRequest with optional withUserId and limit
 * @return list of chat messages
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ code: 'UNAUTHORIZED', error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const withUserIdParam = searchParams.get('withUserId');
    const parsedLimit = parseInt(searchParams.get('limit') || '50', 10);
    const limit = Number.isNaN(parsedLimit) ? 50 : Math.min(Math.max(parsedLimit, 1), 100);

    // always scope queries to the authenticated user's own messages
    let where: {
      OR: Array<
        | { senderId: number; receiverId: number }
        | { senderId: number }
        | { receiverId: number }
      >;
    } = {
      OR: [
        { senderId: session.userId },
        { receiverId: session.userId },
      ],
    };

    if (withUserIdParam !== null && withUserIdParam !== '') {
      const withUserId = /^\d+$/.test(withUserIdParam) ? Number(withUserIdParam) : NaN;
      if (!Number.isSafeInteger(withUserId) || withUserId < 1 || withUserId > 2147483647) {
        return NextResponse.json({ error: 'Invalid withUserId parameter' }, { status: 400 });
      }

      // filter dm conversation between current user and target
      where = {
        OR: [
          { senderId: session.userId, receiverId: withUserId },
          { senderId: withUserId, receiverId: session.userId },
        ],
      };
    }

    const messages = await prisma.message.findMany({
      where,
      take: limit,
      orderBy: { createdAt: 'asc' },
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
          },
        },
        receiver: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    // mask profanities for display
    const displayMessages = messages.map((msg) => ({
      ...msg,
      content: censorProfanities(msg.content),
    }));

    return NextResponse.json(displayMessages);
  } catch (error: any) {
    console.error('[API /api/messages GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch messages' },
      { status: 500 }
    );
  }
}

/**
 * @brief saves a new chat message to the database
 * @param request incoming NextRequest with message payload
 * @return json response with saved message
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ code: 'INVALID_BODY', error: 'Invalid JSON payload' }, { status: 400 });
    }

    const { content, receiverId } = body;
    let { senderId } = body;

    // validate message content
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return NextResponse.json({ code: 'MESSAGE_EMPTY', error: 'Message content cannot be empty' }, { status: 400 });
    }

    if (content.length > 2000) {
      return NextResponse.json({ code: 'MESSAGE_TOO_LONG', error: 'Message content exceeds 2000 characters' }, { status: 400 });
    }

    // determine sender identity from session or authenticated internal ws-server relay
    const session = await getSession(request);
    if (session) {
      senderId = session.userId;
    } else if (!isInternalRequest(request) || !senderId) {
      return NextResponse.json({ code: 'UNAUTHORIZED', error: 'Authentication required' }, { status: 401 });
    }

    const rawSenderId = String(senderId ?? '');
    const rawReceiverId = String(receiverId ?? '');
    const parsedSenderId = /^\d+$/.test(rawSenderId) ? Number(rawSenderId) : NaN;
    const parsedReceiverId = /^\d+$/.test(rawReceiverId) ? Number(rawReceiverId) : NaN;

    if (
      !Number.isSafeInteger(parsedSenderId) || parsedSenderId < 1 || parsedSenderId > 2147483647 ||
      !Number.isSafeInteger(parsedReceiverId) || parsedReceiverId < 1 || parsedReceiverId > 2147483647
    ) {
      return NextResponse.json({ code: 'INVALID_BODY', error: 'Sender and receiver IDs must be valid numbers' }, { status: 400 });
    }

    // verify receiver exists
    const receiverExists = await prisma.user.findUnique({
      where: { id: parsedReceiverId },
      select: { id: true },
    });

    if (!receiverExists) {
      return NextResponse.json({ code: 'USER_NOT_FOUND', error: 'Recipient user does not exist' }, { status: 404 });
    }

    // verify sender and receiver are accepted friends
    const friendship = await prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: parsedSenderId, addresseeId: parsedReceiverId },
          { requesterId: parsedReceiverId, addresseeId: parsedSenderId },
        ],
      },
      select: { id: true },
    });

    if (!friendship) {
      return NextResponse.json(
        { code: 'NOT_FRIENDS', error: 'You can only send messages to accepted friends' },
        { status: 403 }
      );
    }

    // persist raw message in database as sent
    const newMessage = await prisma.message.create({
      data: {
        content: content.trim(),
        senderId: parsedSenderId,
        receiverId: parsedReceiverId,
      },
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
          },
        },
      },
    });

    // mask profanities on returned message for display
    const displayMessage = {
      ...newMessage,
      content: censorProfanities(newMessage.content),
    };

    return NextResponse.json(displayMessage, { status: 201 });
  } catch (error: any) {
    console.error('[API /api/messages POST] Error:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Failed to save message' },
      { status: 500 }
    );
  }
}

/**
 * @brief marks messages from another user as read
 * @param request incoming NextRequest with withUserId or readerId/withUserId
 * @return count of updated messages
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(request);
    const isInternal = !session && isInternalRequest(request);
    if (!session && !isInternal) {
      return NextResponse.json({ code: 'UNAUTHORIZED', error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
    }

    // determine reader id from session or authenticated internal ws-server relay
    const rawReaderId = session ? String(session.userId) : String(body.readerId ?? '');
    const rawWithUserId = String(body.withUserId ?? body.senderId ?? '');
    const readerId = /^\d+$/.test(rawReaderId) ? Number(rawReaderId) : NaN;
    const withUserId = /^\d+$/.test(rawWithUserId) ? Number(rawWithUserId) : NaN;

    if (
      !Number.isSafeInteger(readerId) || readerId < 1 || readerId > 2147483647 ||
      !Number.isSafeInteger(withUserId) || withUserId < 1 || withUserId > 2147483647
    ) {
      return NextResponse.json({ error: 'valid readerId and withUserId required' }, { status: 400 });
    }

    // mark unread messages sent to the reader by withUserId
    const updateResult = await prisma.message.updateMany({
      where: {
        receiverId: readerId,
        senderId: withUserId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return NextResponse.json({
      success: true,
      updated: updateResult.count,
    });
  } catch (error: any) {
    console.error('[API /api/messages PATCH] error:', error);
    return NextResponse.json(
      { error: 'failed to mark messages as read' },
      { status: 500 }
    );
  }
}


