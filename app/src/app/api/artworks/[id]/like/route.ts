import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createAndEmitNotification } from '@/lib/notifications';

/**
 * @brief toggles like on an artwork for current user
 * @param request incoming NextRequest
 * @param params route params containing artwork id
 * @return json response with updated liked status and total count
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
      return NextResponse.json({ error: 'Invalid artwork ID' }, { status: 400 });
    }

    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required to like artworks' }, { status: 401 });
    }

    // verify artwork exists
    const artwork = await prisma.artwork.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        authorId: true,
        isPremium: true,
        author: { select: { monetizationStatus: true } },
      },
    });

    if (!artwork) {
      return NextResponse.json({ error: 'Artwork not found' }, { status: 404 });
    }

    // block liking locked premium artworks
    if (
      artwork.isPremium &&
      artwork.author.monetizationStatus === 'ACTIVE' &&
      artwork.authorId !== session.userId
    ) {
      const subscription = await prisma.subscription.findUnique({
        where: {
          subscriberId_subscribeeId: {
            subscriberId: session.userId,
            subscribeeId: artwork.authorId,
          },
        },
        select: { currentPeriodEnd: true },
      });
      if (!subscription || subscription.currentPeriodEnd <= new Date()) {
        return NextResponse.json(
          { error: 'Subscription required to interact with premium artwork' },
          { status: 403 }
        );
      }
    }

    // check existing like
    const existingLike = await prisma.like.findUnique({
      where: {
        userId_artworkId: {
          userId: session.userId,
          artworkId: id,
        },
      },
    });

    let liked: boolean;

    if (existingLike) {
      // remove like
      await prisma.like.delete({
        where: { id: existingLike.id },
      });
      liked = false;
    } else {
      // add like
      await prisma.like.create({
        data: {
          userId: session.userId,
          artworkId: id,
        },
      });
      liked = true;

      await createAndEmitNotification({
        userId: artwork.authorId,
        actorId: session.userId,
        type: 'LIKE',
        message: `${session.username} liked "${artwork.title}"`,
        link: `/artwork/${id}`,
      });
    }

    // fetch updated count
    const likesCount = await prisma.like.count({
      where: { artworkId: id },
    });

    return NextResponse.json({
      liked,
      likesCount,
    });
  } catch (error: any) {
    console.error('[API /api/artworks/[id]/like POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to toggle like' },
      { status: 500 }
    );
  }
}
