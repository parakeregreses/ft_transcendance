import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticatePublicApi, publicApiJson } from '@/lib/publicApi';
import { sanitizeText, containsProhibitedContent, validateImageUrl } from '@/lib/validation';

/**
 * @brief lists artworks via public api with search and pagination
 * @param request incoming NextRequest with query parameters
 * @return paginated artwork feed response
 */
export async function GET(request: NextRequest) {
  const auth = await authenticatePublicApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '12', 10), 1), 50);
    const skip = (page - 1) * limit;

    const sort = searchParams.get('sort') === 'popular' ? 'popular' : 'recent';
    const authorParam = (searchParams.get('author') || searchParams.get('authorId'))?.trim();
    const search = searchParams.get('search')?.trim();

    const where: Record<string, unknown> = {};

    if (authorParam) {
      const isNumeric = /^\d+$/.test(authorParam);
      if (isNumeric) {
        where.authorId = parseInt(authorParam, 10);
      } else {
        where.author = {
          username: { equals: authorParam, mode: 'insensitive' },
        };
      }
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    // check active subscriptions for key owner
    const subscriptions = await prisma.subscription.findMany({
      where: {
        subscriberId: auth.user.id,
        currentPeriodEnd: { gt: new Date() },
      },
      select: { subscribeeId: true },
    });
    const subscribedIds = new Set(subscriptions.map((s) => s.subscribeeId));

    const [artworksRaw, total] = await Promise.all([
      prisma.artwork.findMany({
        where,
        skip,
        take: limit,
        orderBy:
          sort === 'popular'
            ? { likes: { _count: 'desc' } }
            : { createdAt: 'desc' },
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
              monetizationStatus: true,
            },
          },
          _count: {
            select: {
              likes: true,
              comments: true,
            },
          },
          likes: {
            where: { userId: auth.user.id },
            select: { id: true },
          },
        },
      }),
      prisma.artwork.count({ where }),
    ]);

    const artworks = artworksRaw.map((art) => {
      const isLocked =
        art.isPremium &&
        art.author.monetizationStatus === 'ACTIVE' &&
        art.author.id !== auth.user.id &&
        !subscribedIds.has(art.author.id);

      return {
        id: art.id,
        title: art.title,
        description: isLocked ? null : art.description,
        imageUrl: isLocked ? '/img/lock.svg' : art.imageUrl,
        isPremium: art.isPremium,
        isLocked,
        createdAt: art.createdAt,
        updatedAt: art.updatedAt,
        author: {
          id: art.author.id,
          username: art.author.username,
          avatarUrl: art.author.avatarUrl,
        },
        likesCount: art._count.likes,
        commentsCount: art._count.comments,
        hasLiked: art.likes.length > 0,
      };
    });

    return publicApiJson(
      {
        artworks,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
      auth.rateLimitHeaders,
      200
    );
  } catch (error) {
    console.error('[Public API /api/v1/artworks GET] Error:', error);
    return publicApiJson(
      { error: 'Failed to fetch artworks' },
      auth.rateLimitHeaders,
      500
    );
  }
}

/**
 * @brief publishes a new artwork via public api on behalf of key owner
 * @param request incoming NextRequest with artwork payload
 * @return json response with created artwork
 */
export async function POST(request: NextRequest) {
  const auth = await authenticatePublicApi(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return publicApiJson(
        { error: 'Invalid JSON payload' },
        auth.rateLimitHeaders,
        400
      );
    }

    const { title, description, imageUrl, isPremium } = body;

    // validate and sanitize title
    if (!title || typeof title !== 'string') {
      return publicApiJson(
        { error: 'Title is required' },
        auth.rateLimitHeaders,
        400
      );
    }

    const cleanTitle = sanitizeText(title, 100);
    if (!cleanTitle) {
      return publicApiJson(
        { error: 'Title cannot be empty' },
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

    // validate and sanitize description
    let cleanDescription: string | null = null;
    if (description !== undefined && description !== null) {
      if (typeof description !== 'string') {
        return publicApiJson(
          { error: 'Description must be a string' },
          auth.rateLimitHeaders,
          400
        );
      }
      cleanDescription = sanitizeText(description, 1000);
      if (containsProhibitedContent(cleanDescription).hasProhibited) {
        return publicApiJson(
          { error: 'Description contains prohibited language' },
          auth.rateLimitHeaders,
          400
        );
      }
    }

    // validate image url or data uri
    if (!imageUrl || typeof imageUrl !== 'string' || imageUrl.trim().length === 0) {
      return publicApiJson(
        { error: 'imageUrl (URL or canvas base64 data URI) is required' },
        auth.rateLimitHeaders,
        400
      );
    }

    const imageUrlCheck = validateImageUrl(imageUrl, { allowDataUri: true });
    if (!imageUrlCheck.isValid || !imageUrlCheck.sanitized) {
      return publicApiJson(
        { error: imageUrlCheck.error || 'Invalid imageUrl' },
        auth.rateLimitHeaders,
        400
      );
    }

    if (isPremium !== undefined && typeof isPremium !== 'boolean') {
      return publicApiJson(
        { error: 'isPremium must be a boolean' },
        auth.rateLimitHeaders,
        400
      );
    }

    const wantsPremium = isPremium === true;
    if (wantsPremium) {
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

    const newArtwork = await prisma.artwork.create({
      data: {
        title: cleanTitle,
        description: cleanDescription,
        imageUrl: imageUrlCheck.sanitized,
        isPremium: wantsPremium,
        authorId: auth.user.id,
      },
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
        message: 'Artwork published successfully via Public API',
        artwork: {
          ...newArtwork,
          likesCount: 0,
          commentsCount: 0,
          hasLiked: false,
        },
      },
      auth.rateLimitHeaders,
      201
    );
  } catch (error) {
    console.error('[Public API /api/v1/artworks POST] Error:', error);
    return publicApiJson(
      { error: 'Failed to publish artwork' },
      auth.rateLimitHeaders,
      500
    );
  }
}

