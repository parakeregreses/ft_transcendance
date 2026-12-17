import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

/**
 * @brief lists incoming and outgoing pending friend requests
 * @param request incoming NextRequest
 * @return json with incoming and outgoing arrays
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const [incomingRaw, outgoingRaw] = await Promise.all([
      // requests waiting for current user's approval
      prisma.friendship.findMany({
        where: {
          addresseeId: session.userId,
          status: 'PENDING',
        },
        orderBy: { createdAt: 'desc' },
        include: {
          requester: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
              bio: true,
              isOnline: true,
            },
          },
        },
      }),

      // requests sent by current user waiting for approval
      prisma.friendship.findMany({
        where: {
          requesterId: session.userId,
          status: 'PENDING',
        },
        orderBy: { createdAt: 'desc' },
        include: {
          addressee: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
              bio: true,
              isOnline: true,
            },
          },
        },
      }),
    ]);

    const incoming = incomingRaw.map((f) => ({
      friendshipId: f.id,
      requestedAt: f.createdAt,
      from: f.requester,
    }));

    const outgoing = outgoingRaw.map((f) => ({
      friendshipId: f.id,
      requestedAt: f.createdAt,
      to: f.addressee,
    }));

    return NextResponse.json({
      incoming,
      outgoing,
      totalPending: incoming.length + outgoing.length,
    });
  } catch (error: any) {
    console.error('[API /api/friends/requests GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch friend requests', details: error?.message },
      { status: 500 }
    );
  }
}
