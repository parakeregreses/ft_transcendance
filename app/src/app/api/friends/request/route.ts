import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createAndEmitNotification } from '@/lib/notifications';

/**
 * @brief sends a new friend request to another user
 * @param request incoming NextRequest with target username or id
 * @return json response indicating result or auto-acceptance
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const targetInput = body.target || body.username || body.userId;
    if (!targetInput) {
      return NextResponse.json(
        { error: 'Target user ID or username is required (e.g. { "target": "bob" })' },
        { status: 400 }
      );
    }

    const isNumericId = typeof targetInput === 'number' || /^\d+$/.test(String(targetInput).trim());

    // resolve target user
    const targetUser = await prisma.user.findFirst({
      where: isNumericId
        ? { id: parseInt(String(targetInput), 10) }
        : { username: { equals: String(targetInput).trim(), mode: 'insensitive' } },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json({ error: 'Target user not found' }, { status: 404 });
    }

    // prevent adding oneself
    if (targetUser.id === session.userId) {
      return NextResponse.json(
        { error: 'You cannot send a friend request to yourself' },
        { status: 400 }
      );
    }

    // check existing friendship status
    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: session.userId, addresseeId: targetUser.id },
          { requesterId: targetUser.id, addresseeId: session.userId },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        return NextResponse.json(
          { error: `You are already friends with ${targetUser.username}` },
          { status: 409 }
        );
      }

      if (existing.status === 'BLOCKED') {
        return NextResponse.json(
          { error: 'Unable to send friend request to this user' },
          { status: 403 }
        );
      }

      if (existing.status === 'PENDING') {
        if (existing.requesterId === session.userId) {
          return NextResponse.json(
            { error: 'Friend request is already pending' },
            { status: 409 }
          );
        }

        // auto-accept mutual request
        const accepted = await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: 'ACCEPTED' },
          include: {
            requester: {
              select: { id: true, username: true, avatarUrl: true },
            },
          },
        });

        return NextResponse.json(
          {
            message: `Mutual request detected: You and ${targetUser.username} are now friends!`,
            friendship: accepted,
          },
          { status: 200 }
        );
      }
    }

    // create pending request
    const newFriendship = await prisma.friendship.create({
      data: {
        requesterId: session.userId,
        addresseeId: targetUser.id,
        status: 'PENDING',
      },
      include: {
        addressee: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    await createAndEmitNotification({
      userId: targetUser.id,
      actorId: session.userId,
      type: 'FRIEND_REQUEST',
      message: `${session.username} sent you a friend request`,
      link: '/friends',
    });

    return NextResponse.json(
      {
        message: `Friend request sent to ${targetUser.username}`,
        friendship: newFriendship,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[API /api/friends/request POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to send friend request', details: error?.message },
      { status: 500 }
    );
  }
}
