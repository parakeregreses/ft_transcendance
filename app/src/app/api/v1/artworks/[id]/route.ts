import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticatePublicApi, publicApiJson } from '@/lib/publicApi';
import { sanitizeText, containsProhibitedContent } from '@/lib/validation';

/**
 * @brief retrieves single artwork details via public api
 * @param request incoming NextRequest
 * @param params route params containing artwork id
 * @return json response with artwork object
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticatePublicApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    if (isNaN(id)) {
      return publicApiJson(
        { error: 'Invalid artwork ID' },
        auth.rateLimitHeaders,
        400
      );
    }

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
        likes: {
          where: { userId: auth.user.id },
          select: { id: true },
        },
      },
    });

    if (!artwork) {
      return publicApiJson(
        { error: 'Artwork not found' },
        auth.rateLimitHeaders,
        404
      );
    }

    // check subscription access if artwork is premium
    let isLocked = false;
    if (
      artwork.isPremium &&
      artwork.author.monetizationStatus === 'ACTIVE' &&
      artwork.author.id !== auth.user.id
    ) {
      const subscription = await prisma.subscription.findUnique({
        where: {
          subscriberId_subscribeeId: {
            subscriberId: auth.user.id,
            subscribeeId: artwork.author.id,
          },
        },
        select: { currentPeriodEnd: true },
      });
      isLocked = !subscription || subscription.currentPeriodEnd <= new Date();
    }

    return publicApiJson(
      {
        artwork: {
          id: artwork.id,
          title: artwork.title,
          description: isLocked ? null : artwork.description,
          imageUrl: isLocked ? '/img/lock.svg' : artwork.imageUrl,
          isPremium: artwork.isPremium,
          isLocked,
          createdAt: artwork.createdAt,
          updatedAt: artwork.updatedAt,
          author: {
            id: artwork.author.id,
            username: artwork.author.username,
            avatarUrl: artwork.author.avatarUrl,
            bio: artwork.author.bio,
          },
          likesCount: artwork._count.likes,
          commentsCount: artwork._count.comments,
          hasLiked: artwork.likes.length > 0,
          comments: isLocked ? [] : artwork.comments,
        },
      },
      auth.rateLimitHeaders,
      200
    );
  } catch (error) {
    console.error('[Public API /api/v1/artworks/[id] GET] Error:', error);
    return publicApiJson(
      { error: 'Failed to fetch artwork' },
      auth.rateLimitHeaders,
      500
    );
  }
}

/**
 * @brief updates artwork via public api (author, admin, or moderator)
 * @param request incoming NextRequest with update fields
 * @param params route params containing artwork id
 * @return json response with updated artwork
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticatePublicApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    if (isNaN(id)) {
      return publicApiJson(
        { error: 'Invalid artwork ID' },
        auth.rateLimitHeaders,
        400
      );
    }

    const existingArtwork = await prisma.artwork.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });

    if (!existingArtwork) {
      return publicApiJson(
        { error: 'Artwork not found' },
        auth.rateLimitHeaders,
        404
      );
    }

    const isAuthor = existingArtwork.authorId === auth.user.id;
    const isAdminOrMod = auth.user.role === 'ADMIN' || auth.user.role === 'MODERATOR';

    if (!isAuthor && !isAdminOrMod) {
      return publicApiJson(
        { error: 'Forbidden: Only the artwork author or a moderator can update this artwork' },
        auth.rateLimitHeaders,
        403
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return publicApiJson(
        { error: 'Invalid JSON payload' },
        auth.rateLimitHeaders,
        400
      );
    }

    const { title, description, isPremium } = body;

    if (title === undefined && description === undefined && isPremium === undefined) {
      return publicApiJson(
        { error: 'At least one field (title, description, isPremium) must be provided' },
        auth.rateLimitHeaders,
        400
      );
    }

    const updateData: {
      title?: string;
      description?: string | null;
      isPremium?: boolean;
    } = {};

    if (title !== undefined) {
      if (typeof title !== 'string') {
        return publicApiJson(
          { error: 'Title must be a string' },
          auth.rateLimitHeaders,
          400
        );
      }
      const cleanTitle = sanitizeText(title, 100);
      if (!cleanTitle) {
        return publicApiJson(
          { error: 'Title must be between 1 and 100 characters' },
          auth.rateLimitHeaders,
          400
        );
      }
      if (containsProhibitedContent(cleanTitle).hasProhibited) {
        return publicApiJson(
          { error: 'Title contains prohibited language' },
          auth.rateLimitHeaders,
          400
        );
      }
      updateData.title = cleanTitle;
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== 'string') {
        return publicApiJson(
          { error: 'Description must be a string or null' },
          auth.rateLimitHeaders,
          400
        );
      }
      if (typeof description === 'string') {
        const cleanDesc = sanitizeText(description, 1000);
        if (containsProhibitedContent(cleanDesc).hasProhibited) {
          return publicApiJson(
            { error: 'Description contains prohibited language' },
            auth.rateLimitHeaders,
            400
          );
        }
        updateData.description = cleanDesc;
      } else {
        updateData.description = null;
      }
    }

    if (isPremium !== undefined) {
      if (!isAuthor) {
        return publicApiJson(
          { error: 'Forbidden: Only the artwork author can change the premium flag' },
          auth.rateLimitHeaders,
          403
        );
      }
      if (typeof isPremium !== 'boolean') {
        return publicApiJson(
          { error: 'isPremium must be a boolean' },
          auth.rateLimitHeaders,
          400
        );
      }
      if (isPremium) {
        const owner = await prisma.user.findUnique({
          where: { id: auth.user.id },
          select: { monetizationStatus: true },
        });
        if (owner?.monetizationStatus !== 'ACTIVE') {
          return publicApiJson(
            { error: 'Premium artworks require active monetization' },
            auth.rateLimitHeaders,
            403
          );
        }
      }
      updateData.isPremium = isPremium;
    }

    const updated = await prisma.artwork.update({
      where: { id },
      data: updateData,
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
          },
        },
      },
    });

    return publicApiJson(
      {
        message: 'Artwork updated successfully',
        artwork: updated,
      },
      auth.rateLimitHeaders,
      200
    );
  } catch (error) {
    console.error('[Public API /api/v1/artworks/[id] PUT] Error:', error);
    return publicApiJson(
      { error: 'Failed to update artwork' },
      auth.rateLimitHeaders,
      500
    );
  }
}

/**
 * @brief deletes an artwork via public api (author, admin, or moderator)
 * @param request incoming NextRequest
 * @param params route params containing artwork id
 * @return json response confirming deletion
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await authenticatePublicApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    if (isNaN(id)) {
      return publicApiJson(
        { error: 'Invalid artwork ID' },
        auth.rateLimitHeaders,
        400
      );
    }

    const artwork = await prisma.artwork.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });

    if (!artwork) {
      return publicApiJson(
        { error: 'Artwork not found' },
        auth.rateLimitHeaders,
        404
      );
    }

    const isAuthor = artwork.authorId === auth.user.id;
    const isAdminOrMod = auth.user.role === 'ADMIN' || auth.user.role === 'MODERATOR';

    if (!isAuthor && !isAdminOrMod) {
      return publicApiJson(
        { error: 'Forbidden: You do not have permission to delete this artwork' },
        auth.rateLimitHeaders,
        403
      );
    }

    await prisma.artwork.delete({
      where: { id },
    });

    return publicApiJson(
      {
        message: 'Artwork deleted successfully',
        id,
      },
      auth.rateLimitHeaders,
      200
    );
  } catch (error) {
    console.error('[Public API /api/v1/artworks/[id] DELETE] Error:', error);
    return publicApiJson(
      { error: 'Failed to delete artwork' },
      auth.rateLimitHeaders,
      500
    );
  }
}

