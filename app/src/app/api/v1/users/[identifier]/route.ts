import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticatePublicApi, publicApiJson } from '@/lib/publicApi';

/**
 * @brief retrieves user profile and stats via public api
 * @param request incoming NextRequest
 * @param params route params containing user identifier
 * @return json response with user profile object
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ identifier: string }> }
) {
  const auth = await authenticatePublicApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { identifier } = await params;

    if (!identifier) {
      return publicApiJson(
        { error: 'Missing user identifier' },
        auth.rateLimitHeaders,
        400
      );
    }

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
            description: true,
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
      return publicApiJson(
        { error: 'User not found' },
        auth.rateLimitHeaders,
        404
      );
    }

    // check if api key owner is author or active subscriber
    let hasPremiumAccess = auth.user.id === user.id;
    if (!hasPremiumAccess) {
      const subscription = await prisma.subscription.findUnique({
        where: {
          subscriberId_subscribeeId: {
            subscriberId: auth.user.id,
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
        description: isLocked ? null : art.description,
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

    return publicApiJson(
      {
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
      },
      auth.rateLimitHeaders,
      200
    );
  } catch (error) {
    console.error('[Public API /api/v1/users/[identifier] GET] Error:', error);
    return publicApiJson(
      { error: 'Failed to fetch user profile' },
      auth.rateLimitHeaders,
      500
    );
  }
}

