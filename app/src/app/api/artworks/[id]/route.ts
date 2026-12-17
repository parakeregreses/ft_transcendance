import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createAndEmitNotification } from '@/lib/notifications';

/**
 * @brief retrieves single artwork details with comments
 * @param request incoming NextRequest
 * @param params route params containing artwork id
 * @return json response with artwork object
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    if (isNaN(id)) {
      return NextResponse.json({ error: 'Invalid artwork ID' }, { status: 400 });
    }

    const session = await getSession(request);

    const artwork = await prisma.artwork.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        imageUrl: true,
        isPremium: true,
        createdAt: true,
        updatedAt: true,
        author: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
            bio: true,
            monetizationStatus: true,
          },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
        comments: {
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
          orderBy: { createdAt: 'asc' },
        },
        ...(session ? {
          likes: {
            where: { userId: session.userId },
            select: { id: true },
          },
        } : {}),
      },
    });

    if (!artwork) {
      return NextResponse.json({ error: 'Artwork not found' }, { status: 404 });
    }

    // check subscription access if artwork is premium
    let isLocked = false;
    if (artwork.isPremium && artwork.author.monetizationStatus === 'ACTIVE') {
      if (!session) {
        isLocked = true;
      } else if (artwork.author.id !== session.userId) {
        const subscription = await prisma.subscription.findUnique({
          where: {
            subscriberId_subscribeeId: {
              subscriberId: session.userId,
              subscribeeId: artwork.author.id,
            },
          },
          select: { currentPeriodEnd: true },
        });
        isLocked = !subscription || subscription.currentPeriodEnd <= new Date();
      }
    }

    const hasLiked = session ? ((artwork as any).likes?.length > 0) : false;

    return NextResponse.json({
      artwork: {
        id: artwork.id,
        title: artwork.title,
        description: isLocked ? null : artwork.description,
        imageUrl: isLocked ? '/img/lock.svg' : artwork.imageUrl,
        isPremium: artwork.isPremium,
        isLocked,
        createdAt: artwork.createdAt,
        updatedAt: artwork.updatedAt,
        author: artwork.author,
        likesCount: artwork._count.likes,
        commentsCount: artwork._count.comments,
        hasLiked,
        comments: isLocked ? [] : artwork.comments,
      },
    });
  } catch (error: any) {
    console.error('[API /api/artworks/[id] GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch artwork', details: error?.message },
      { status: 500 }
    );
  }
}

/**
 * @brief updates artwork title and description (author, moderator, or admin)
 * @param request incoming NextRequest with title and description
 * @param params route params containing artwork id
 * @return json response with updated artwork
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    if (isNaN(id)) {
      return NextResponse.json({ error: 'Invalid artwork ID' }, { status: 400 });
    }

    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const existingArtwork = await prisma.artwork.findUnique({
      where: { id },
      select: { authorId: true, title: true, description: true },
    });

    if (!existingArtwork) {
      return NextResponse.json({ error: 'Artwork not found' }, { status: 404 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true, monetizationStatus: true },
    });
    const isAuthor = existingArtwork.authorId === session.userId;
    const isStaff = user?.role === 'ADMIN' || user?.role === 'MODERATOR';
    if (!isAuthor && !isStaff) {
      return NextResponse.json(
        { error: 'Permission denied: Only the author, a moderator, or an admin can edit this artwork' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const { title, description, isPremium } = body;
    const updateData: { title?: string; description?: string | null; isPremium?: boolean } = {};

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 100) {
        return NextResponse.json({ error: 'Title must be between 1 and 100 characters' }, { status: 400 });
      }
      updateData.title = title.trim();
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== 'string') {
        return NextResponse.json({ error: 'Description must be a string or null' }, { status: 400 });
      }
      if (typeof description === 'string' && description.length > 1000) {
        return NextResponse.json({ error: 'Description must not exceed 1000 characters' }, { status: 400 });
      }
      updateData.description = description ? description.trim() : null;
    }

    if (isPremium !== undefined) {
      if (!isAuthor) {
        return NextResponse.json({ error: 'Only the author can change the premium flag' }, { status: 403 });
      }
      if (typeof isPremium !== 'boolean') {
        return NextResponse.json({ error: 'isPremium must be a boolean' }, { status: 400 });
      }
      if (isPremium && user?.monetizationStatus !== 'ACTIVE') {
        return NextResponse.json({ error: 'Premium artworks require active monetization' }, { status: 403 });
      }
      updateData.isPremium = isPremium;
    }

    const updated = await prisma.artwork.update({
      where: { id },
      data: updateData,
    });

    const titleChanged = updateData.title !== undefined && updateData.title !== existingArtwork.title;
    const descriptionChanged = updateData.description !== undefined && updateData.description !== existingArtwork.description;
    if (!isAuthor && (titleChanged || descriptionChanged)) {
      const edited = titleChanged && descriptionChanged ? 'title,description' : titleChanged ? 'title' : 'description';
      const what = titleChanged && descriptionChanged ? 'title and the description' : edited;
      await createAndEmitNotification({
        userId: existingArtwork.authorId,
        actorId: session.userId,
        type: 'ARTWORK_EDIT',
        message: `${session.username} edited the ${what} of "${updated.title}"`,
        link: `/artwork/${id}?edited=${edited}`,
      });
    }

    return NextResponse.json({
      message: 'Artwork updated successfully',
      artwork: updated,
    });
  } catch (error: any) {
    console.error('[API /api/artworks/[id] PUT] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update artwork', details: error?.message },
      { status: 500 }
    );
  }
}

/**
 * @brief deletes an artwork (author, admin, or moderator)
 * @param request incoming NextRequest
 * @param params route params containing artwork id
 * @return json response indicating deletion
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    if (isNaN(id)) {
      return NextResponse.json({ error: 'Invalid artwork ID' }, { status: 400 });
    }

    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const artwork = await prisma.artwork.findUnique({
      where: { id },
      select: { id: true, authorId: true, title: true },
    });

    if (!artwork) {
      return NextResponse.json({ error: 'Artwork not found' }, { status: 404 });
    }

    // check user role
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true },
    });

    const isAuthor = artwork.authorId === session.userId;
    const isAdminOrMod = user?.role === 'ADMIN' || user?.role === 'MODERATOR';

    if (!isAuthor && !isAdminOrMod) {
      return NextResponse.json(
        { error: 'Permission denied: You do not have permission to delete this artwork' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    let reason = '';
    if (body && typeof body === 'object' && body.reason != null && body.reason !== '') {
      if (typeof body.reason !== 'string' || body.reason.trim().length > 300) {
        return NextResponse.json({ error: 'Reason must not exceed 300 characters' }, { status: 400 });
      }
      reason = body.reason.trim();
    }

    await prisma.artwork.delete({
      where: { id },
    });

    if (!isAuthor) {
      await createAndEmitNotification({
        userId: artwork.authorId,
        actorId: session.userId,
        type: 'ARTWORK_DELETE',
        message: reason
          ? `${session.username} deleted "${artwork.title}". Reason: ${reason}`
          : `${session.username} deleted "${artwork.title}"`,
      });
    }

    return NextResponse.json({
      message: 'Artwork deleted successfully',
      id,
    });
  } catch (error: any) {
    console.error('[API /api/artworks/[id] DELETE] Error:', error);
    return NextResponse.json(
      { error: 'Failed to delete artwork', details: error?.message },
      { status: 500 }
    );
  }
}
