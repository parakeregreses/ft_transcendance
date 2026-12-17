import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { pageFriends } from '@/lib/pagedLists';

/**
 * @brief returns the list of accepted friends for a user
 * @param request incoming NextRequest with optional online filter
 * @param params route params containing user identifier
 * @return json response with friends list
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ identifier: string }> }
) {
  try {
    const { identifier } = await params;

    if (!identifier) {
      return NextResponse.json({ error: 'Missing user identifier' }, { status: 400 });
    }

    const isNumericId = /^\d+$/.test(identifier);

    // find target user
    const targetUser = await prisma.user.findFirst({
      where: isNumericId
        ? { id: parseInt(identifier, 10) }
        : { username: { equals: identifier, mode: 'insensitive' } },
      select: {
        id: true,
        username: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    if (limitParam) {
      const cursorParam = searchParams.get('cursor');
      const cursor = cursorParam && /^\d+$/.test(cursorParam) ? parseInt(cursorParam, 10) : null;
      const page = await pageFriends(targetUser.id, cursor);
      const friends = searchParams.get('online') === 'true'
        ? page.friends.filter((friend) => friend.isOnline)
        : page.friends;

      return NextResponse.json({
        user: {
          id: targetUser.id,
          username: targetUser.username,
        },
        total: friends.length,
        hasMore: page.hasMore,
        friends,
      });
    }

    // fetch accepted friendships
    const friendships = await prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: targetUser.id },
          { addresseeId: targetUser.id },
        ],
      },
      include: {
        requester: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
            bio: true,
            isOnline: true,
            lastSeenAt: true,
          },
        },
        addressee: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
            bio: true,
            isOnline: true,
            lastSeenAt: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    // pick the other person in each friendship
    let friends = friendships.map((f) => {
      const isRequester = f.requesterId === targetUser.id;
      const friendData = isRequester ? f.addressee : f.requester;

      return {
        friendshipId: f.id,
        friendsSince: f.createdAt,
        ...friendData,
      };
    });

    // optional online status filter
    if (searchParams.get('online') === 'true') {
      friends = friends.filter((friend) => friend.isOnline);
    }

    return NextResponse.json({
      user: {
        id: targetUser.id,
        username: targetUser.username,
      },
      total: friends.length,
      friends,
    });
  } catch (error: any) {
    console.error('[API /api/users/[identifier]/friends] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch friends list', details: error?.message },
      { status: 500 }
    );
  }
}