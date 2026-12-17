import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createAndEmitNotification } from '@/lib/notifications';

/**
 * @brief responds to friend request with ACCEPT, REJECT, or BLOCK
 * @param request incoming NextRequest with action
 * @param params route params containing friendship id
 * @return json response indicating outcome
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
      return NextResponse.json({ code: 'FRIEND_REQUEST_NOT_FOUND', error: 'Invalid friendship ID' }, { status: 400 });
    }

    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ code: 'UNAUTHORIZED', error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ code: 'INVALID_BODY', error: 'Invalid JSON payload' }, { status: 400 });
    }

    const action = String(body.action || '').toUpperCase().trim();
    if (!['ACCEPT', 'REJECT', 'BLOCK'].includes(action)) {
      return NextResponse.json(
        { code: 'INVALID_BODY', error: 'Action must be one of: ACCEPT, REJECT, BLOCK' },
        { status: 400 }
      );
    }

    const friendship = await prisma.friendship.findUnique({
      where: { id },
      include: {
        requester: { select: { id: true, username: true, avatarUrl: true } },
        addressee: { select: { id: true, username: true, avatarUrl: true } },
      },
    });

    if (!friendship) {
      return NextResponse.json({ code: 'FRIEND_REQUEST_NOT_FOUND', error: 'Friendship request not found' }, { status: 404 });
    }

    const isAddressee = friendship.addresseeId === session.userId;
    const isRequester = friendship.requesterId === session.userId;

    if (!isAddressee && !isRequester) {
      return NextResponse.json({ code: 'FORBIDDEN', error: 'Permission denied: Not a participant in this friendship' }, { status: 403 });
    }

    // accept action: recipient only, and only while request is pending
    if (action === 'ACCEPT') {
      if (!isAddressee) {
        return NextResponse.json(
          { code: 'FORBIDDEN', error: 'Permission denied: Only the recipient can accept a friend request' },
          { status: 403 }
        );
      }

      if (friendship.status === 'ACCEPTED') {
        return NextResponse.json({ message: 'Friend request was already accepted', friendship }, { status: 200 });
      }

      if (friendship.status !== 'PENDING') {
        return NextResponse.json(
          { code: 'FRIEND_NOT_PENDING', error: 'Only pending friend requests can be accepted' },
          { status: 403 }
        );
      }

      const updated = await prisma.friendship.update({
        where: { id },
        data: { status: 'ACCEPTED' },
        include: {
          requester: { select: { id: true, username: true, avatarUrl: true, isOnline: true } },
          addressee: { select: { id: true, username: true, avatarUrl: true, isOnline: true } },
        },
      });

      await createAndEmitNotification({
        userId: friendship.requesterId,
        actorId: session.userId,
        type: 'FRIEND_REQUEST',
        message: `${friendship.addressee.username} accepted your friend request`,
        link: `/user/${friendship.addressee.username}`,
      });

      return NextResponse.json({
        message: `Accepted friend request from ${friendship.requester.username}`,
        friendship: updated,
      });
    }

    // reject action: only valid for pending friend requests
    if (action === 'REJECT') {
      if (friendship.status !== 'PENDING') {
        return NextResponse.json(
          { code: 'FRIEND_NOT_PENDING', error: 'Only pending friend requests can be rejected' },
          { status: 403 }
        );
      }

      await prisma.friendship.delete({
        where: { id },
      });

      return NextResponse.json({
        message: 'Friend request declined',
        id,
      });
    }

    // block action: store blocker as requesterId so only the blocker can unblock later
    if (action === 'BLOCK') {
      if (friendship.status === 'BLOCKED') {
        return NextResponse.json(
          { code: 'FRIEND_ALREADY_BLOCKED', error: 'This relationship is already blocked' },
          { status: 403 }
        );
      }

      const otherUserId = isRequester ? friendship.addresseeId : friendship.requesterId;
      const blocked = await prisma.friendship.update({
        where: { id },
        data: {
          status: 'BLOCKED',
          requesterId: session.userId,
          addresseeId: otherUserId,
        },
      });

      return NextResponse.json({
        message: 'User blocked',
        friendship: blocked,
      });
    }

    return NextResponse.json({ code: 'INVALID_BODY', error: 'Unhandled action' }, { status: 400 });
  } catch (error: any) {
    console.error('[API /api/friends/[id] PATCH] Error:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Failed to process friend request' },
      { status: 500 }
    );
  }
}

/**
 * @brief deletes a friendship or cancels a pending request
 * @param request incoming NextRequest
 * @param params route params containing friendship id
 * @return json response indicating deletion
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
      return NextResponse.json({ code: 'FRIEND_REQUEST_NOT_FOUND', error: 'Invalid friendship ID' }, { status: 400 });
    }

    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ code: 'UNAUTHORIZED', error: 'Authentication required' }, { status: 401 });
    }

    const friendship = await prisma.friendship.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        requesterId: true,
        addresseeId: true,
      },
    });

    if (!friendship) {
      return NextResponse.json({ code: 'FRIEND_REQUEST_NOT_FOUND', error: 'Friendship record not found' }, { status: 404 });
    }

    if (friendship.requesterId !== session.userId && friendship.addresseeId !== session.userId) {
      return NextResponse.json({ code: 'FORBIDDEN', error: 'Permission denied: You are not part of this friendship' }, { status: 403 });
    }

    // prevent a blocked user from deleting the block record to unblock themselves
    if (friendship.status === 'BLOCKED' && friendship.requesterId !== session.userId) {
      return NextResponse.json(
        { code: 'FORBIDDEN', error: 'Permission denied: You cannot remove a block placed on you' },
        { status: 403 }
      );
    }

    // prevent a stale cancel-request click from deleting an already-accepted friendship
    const expectedStatus = request.nextUrl.searchParams.get('status')?.toUpperCase().trim();
    if (expectedStatus === 'PENDING' && friendship.status !== 'PENDING') {
      return NextResponse.json(
        {
          code: 'FRIEND_NOT_PENDING',
          status: friendship.status,
          error: 'Friend request is no longer pending',
        },
        { status: 409 }
      );
    }

    await prisma.friendship.delete({
      where: { id },
    });

    return NextResponse.json({
      message: 'Friend removed successfully',
      id,
    });
  } catch (error: any) {
    console.error('[API /api/friends/[id] DELETE] Error:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Failed to remove friend' },
      { status: 500 }
    );
  }
}
