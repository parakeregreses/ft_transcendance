import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

/**
 * @brief retrieves user profile and stats by id or username
 * @param request incoming NextRequest
 * @param params route params containing identifier
 * @return json response with user data or error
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

    const session = await getSession(request);
    const isNumericId = /^\d+$/.test(identifier);

    const user = await prisma.user.findFirst({
      where: isNumericId
        ? { id: parseInt(identifier, 10) }
        : { username: { equals: identifier, mode: 'insensitive' } },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        bio: true,
        role: true,
        monetizationStatus: true,
        isOnline: true,
        lastSeenAt: true,
        createdAt: true,
        _count: {
          select: {
            artworks: true,
            likes: true,
          },
        },
        artworks: {
          select: {
            id: true,
            title: true,
            imageUrl: true,
            isPremium: true,
            createdAt: true,
          },
          take: 12,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // check if viewer is author or active subscriber
    let hasPremiumAccess = Boolean(session && session.userId === user.id);
    if (session && !hasPremiumAccess) {
      const subscription = await prisma.subscription.findUnique({
        where: {
          subscriberId_subscribeeId: {
            subscriberId: session.userId,
            subscribeeId: user.id,
          },
        },
        select: { currentPeriodEnd: true },
      });
      hasPremiumAccess = Boolean(subscription && subscription.currentPeriodEnd > new Date());
    }

    const recentArtworks = user.artworks.map((art) => {
      const isLocked =
        art.isPremium &&
        user.monetizationStatus === 'ACTIVE' &&
        !hasPremiumAccess;
      return {
        ...art,
        imageUrl: isLocked ? '/img/lock.svg' : art.imageUrl,
        isLocked,
      };
    });

    // count accepted friendships
    const friendsCount = await prisma.friendship.count({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: user.id }, { addresseeId: user.id }],
      },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        role: user.role,
        isOnline: user.isOnline,
        lastSeenAt: user.lastSeenAt,
        createdAt: user.createdAt,
        stats: {
          artworksCount: user._count.artworks,
          likesCount: user._count.likes,
          friendsCount,
        },
        recentArtworks,
      },
    });
  } catch (error: any) {
    console.error('[API /api/users/[identifier]] Failed to fetch user:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch user',
        details: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}
