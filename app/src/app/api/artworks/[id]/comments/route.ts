import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createAndEmitNotification } from '@/lib/notifications';

/**
 * @brief retrieves comments for a specific artwork
 * @param request incoming NextRequest
 * @param params route params containing artwork id
 * @return json response with comments list
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
      return NextResponse.json({ error: 'Invalid artwork ID' }, { status: 400 });
    }

    const artwork = await prisma.artwork.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        isPremium: true,
        author: { select: { monetizationStatus: true } },
      },
    });

    if (!artwork) {
      return NextResponse.json({ error: 'Artwork not found' }, { status: 404 });
    }

    // block reading comments on locked premium artworks
    if (artwork.isPremium && artwork.author.monetizationStatus === 'ACTIVE') {
      const session = await getSession(request);
      if (!session) {
        return NextResponse.json(
          { error: 'Subscription required to view comments on premium artwork' },
          { status: 403 }
        );
      }
      if (artwork.authorId !== session.userId) {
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
            { error: 'Subscription required to view comments on premium artwork' },
            { status: 403 }
          );
        }
      }
    }

    const comments = await prisma.comment.findMany({
      where: { artworkId: id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        content: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    return NextResponse.json({ comments });
  } catch (error: any) {
    console.error('[API /api/artworks/[id]/comments GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch comments' },
      { status: 500 }
    );
  }
}

/**
 * @brief adds a new comment to an artwork
 * @param request incoming NextRequest with comment content
 * @param params route params containing artwork id
 * @return json response with created comment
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
      return NextResponse.json({ error: 'Authentication required to post comments' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const { content } = body;
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return NextResponse.json({ error: 'Comment content cannot be empty' }, { status: 400 });
    }

    if (content.length > 500) {
      return NextResponse.json({ error: 'Comment must not exceed 500 characters' }, { status: 400 });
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

    // block commenting on locked premium artworks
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
          { error: 'Subscription required to comment on premium artwork' },
          { status: 403 }
        );
      }
    }

    const newComment = await prisma.comment.create({
      data: {
        content: content.trim(),
        artworkId: id,
        userId: session.userId,
      },
      select: {
        id: true,
        content: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    await createAndEmitNotification({
      userId: artwork.authorId,
      actorId: session.userId,
      type: 'COMMENT',
      message: `${session.username} commented on "${artwork.title}"`,
      link: `/artwork/${id}`,
    });

    return NextResponse.json(
      {
        message: 'Comment posted successfully',
        comment: newComment,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[API /api/artworks/[id]/comments POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to post comment' },
      { status: 500 }
    );
  }
}
