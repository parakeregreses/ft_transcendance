import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

/**
 * @brief returns the current user's accepted friends list
 * @param request incoming NextRequest with optional online filter
 * @return json response with list of friends
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const friendships = await prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: session.userId },
          { addresseeId: session.userId },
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

    let friends = friendships.map((f) => {
      const isRequester = f.requesterId === session.userId;
      const friendData = isRequester ? f.addressee : f.requester;

      return {
        friendshipId: f.id,
        friendsSince: f.createdAt,
        ...friendData,
      };
    });

    const { searchParams } = new URL(request.url);
    if (searchParams.get('online') === 'true') {
      friends = friends.filter((friend) => friend.isOnline);
    }

    return NextResponse.json({
      total: friends.length,
      friends,
    });
  } catch (error: any) {
    console.error('[API /api/friends GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch friends list', details: error?.message },
      { status: 500 }
    );
  }
}
