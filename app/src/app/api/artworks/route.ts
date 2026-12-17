import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { saveArtworkBuffer } from '@/lib/artworkImage';
import { validateImageUrl } from '@/lib/validation';

/**
 * @brief returns paginated list of artworks with sort and search filters
 * @param request incoming NextRequest with query params
 * @return paginated artwork feed response
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '12', 10), 1), 50);
    const cursorParam = searchParams.get('cursor');
    const cursorId = cursorParam && /^\d+$/.test(cursorParam) ? parseInt(cursorParam, 10) : null;
    const skip = cursorId ? 1 : (page - 1) * limit;

    const sort = searchParams.get('sort') === 'popular' ? 'popular' : 'recent';
    const filter = searchParams.get('filter');
    const authorParam = (searchParams.get('author') || searchParams.get('authorId'))?.trim();
    const search = searchParams.get('search')?.trim();

    const session = await getSession(request);

    const where: any = {};

    if (filter === 'friends' && session) {
      const friendships = await prisma.friendship.findMany({
        where: {
          status: 'ACCEPTED',
          OR: [
            { requesterId: session.userId },
            { addresseeId: session.userId },
          ],
        },
        select: {
          requesterId: true,
          addresseeId: true,
        },
      });

      const friendIds = friendships.map((f) =>
        f.requesterId === session.userId ? f.addresseeId : f.requesterId
      );

      where.authorId = { in: friendIds };
    } else if (authorParam) {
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

    // check viewer active subscriptions for premium access
    let subscribedIds = new Set<number>();
    if (session) {
      const subscriptions = await prisma.subscription.findMany({
        where: {
          subscriberId: session.userId,
          currentPeriodEnd: { gt: new Date() },
        },
        select: {
          subscribeeId: true,
        },
      });
      subscribedIds = new Set(subscriptions.map((s) => s.subscribeeId));
    }

    const [artworksRaw, total] = await Promise.all([
      prisma.artwork.findMany({
        where,
        ...(cursorId ? { cursor: { id: cursorId } } : {}),
        skip,
        take: limit + 1,
        orderBy: sort === 'popular'
          ? [{ likes: { _count: 'desc' } }, { id: 'desc' }]
          : [{ createdAt: 'desc' }, { id: 'desc' }],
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
          ...(session ? {
            likes: {
              where: { userId: session.userId },
              select: { id: true },
            },
          } : {}),
        },
      }),
      prisma.artwork.count({ where }),
    ]);

    const hasMore = artworksRaw.length > limit;
    const slicedArtworks = hasMore ? artworksRaw.slice(0, limit) : artworksRaw;

    const artworks = slicedArtworks.map((art: any) => {
      const isLocked = Boolean(
        art.isPremium &&
        art.author.monetizationStatus === 'ACTIVE' &&
        (!session || (art.author.id !== session.userId && !subscribedIds.has(art.author.id)))
      );

      return {
        id: art.id,
        title: art.title,
        description: isLocked ? null : art.description,
        imageUrl: isLocked ? '/img/lock.svg' : art.imageUrl,
        isPremium: art.isPremium,
        isLocked,
        createdAt: art.createdAt,
        updatedAt: art.updatedAt,
        author: art.author,
        likesCount: art._count.likes,
        commentsCount: art._count.comments,
        hasLiked: session ? (art.likes?.length > 0) : false,
      };
    });

    return NextResponse.json({
      artworks,
      hasMore,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error('[API /api/artworks GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch artworks', details: error?.message },
      { status: 500 }
    );
  }
}

type ArtworkDraft = {
  title: unknown;
  description: unknown;
  imageUrl: unknown;
  isPremium: unknown;
};

function readText(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/**
 * @brief checks title, description and image, then stores the artwork for the logged-in user
 */
async function publishArtwork(userId: number, draft: ArtworkDraft) {
  const title = readText(draft.title);
  if (!title || title.trim().length === 0) {
    return NextResponse.json({ error: 'Title is required' }, { status: 400 });
  }
  if (title.trim().length > 100) {
    return NextResponse.json({ error: 'Title must not exceed 100 characters' }, { status: 400 });
  }

  let description: string | null = null;
  if (draft.description !== undefined && draft.description !== null && draft.description !== '') {
    if (typeof draft.description !== 'string') {
      return NextResponse.json({ error: 'Description must be a string' }, { status: 400 });
    }
    if (draft.description.length > 1000) {
      return NextResponse.json({ error: 'Description must not exceed 1000 characters' }, { status: 400 });
    }
    description = draft.description.trim() || null;
  }

  const imageUrl = readText(draft.imageUrl);
  if (!imageUrl || imageUrl.trim().length === 0) {
    return NextResponse.json({ error: 'Image URL or canvas export data is required' }, { status: 400 });
  }
  const imageUrlCheck = validateImageUrl(imageUrl, { allowDataUri: true });
  if (!imageUrlCheck.isValid || !imageUrlCheck.sanitized) {
    return NextResponse.json({ error: imageUrlCheck.error || 'Invalid image URL' }, { status: 400 });
  }

  const wantsPremium = draft.isPremium === true || draft.isPremium === 'true';
  if (wantsPremium) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { monetizationStatus: true },
    });
    if (user?.monetizationStatus !== 'ACTIVE') {
      return NextResponse.json({ error: 'Premium artworks require an active monetization' }, { status: 400 });
    }
  }

  const newArtwork = await prisma.artwork.create({
    data: {
      title: title.trim(),
      description,
      imageUrl: imageUrlCheck.sanitized,
      isPremium: wantsPremium,
      authorId: userId,
    },
    select: {
      id: true,
      title: true,
      description: true,
      imageUrl: true,
      isPremium: true,
      createdAt: true,
      author: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });

  return NextResponse.json(
    {
      message: 'Artwork published successfully',
      artwork: {
        ...newArtwork,
        likesCount: 0,
        commentsCount: 0,
        hasLiked: false,
      },
    },
    { status: 201 }
  );
}

/**
 * @brief creates and publishes a new artwork
 * @param request JSON body, or a multipart file with title, description and isPremium
 * @return json response with created artwork details
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required to publish artwork' }, { status: 401 });
    }

    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData().catch(() => null);
      if (!formData) {
        return NextResponse.json({ error: 'Invalid multipart form data' }, { status: 400 });
      }

      const fileEntry = formData.get('file');
      if (!fileEntry || typeof fileEntry === 'string' || !('arrayBuffer' in fileEntry)) {
        return NextResponse.json({ error: 'Image file is required under the "file" field' }, { status: 400 });
      }

      const buffer = Buffer.from(await fileEntry.arrayBuffer());
      const saved = await saveArtworkBuffer(buffer, session.userId);
      if (!saved.isValid || !saved.imageUrl) {
        return NextResponse.json({ error: saved.error || 'Invalid image file' }, { status: 400 });
      }

      return publishArtwork(session.userId, {
        title: formData.get('title'),
        description: formData.get('description'),
        imageUrl: saved.imageUrl,
        isPremium: formData.get('isPremium'),
      });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    return publishArtwork(session.userId, {
      title: body.title,
      description: body.description,
      imageUrl: body.imageUrl,
      isPremium: body.isPremium,
    });
  } catch (error: any) {
    console.error('[API /api/artworks POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to publish artwork', details: error?.message },
      { status: 500 }
    );
  }
}
