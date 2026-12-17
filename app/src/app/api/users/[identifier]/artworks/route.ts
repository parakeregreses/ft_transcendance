import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { pageArtworks, viewerArtworkAccess } from '@/lib/pagedLists';

/**
 * @brief returns one page of a user's artworks
 * @route GET /api/users/[identifier]/artworks?limit=10&cursor=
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

    const isNumericId = /^\d+$/.test(identifier);
    const user = await prisma.user.findFirst({
      where: isNumericId
        ? { id: parseInt(identifier, 10) }
        : { username: { equals: identifier, mode: 'insensitive' } },
      select: { id: true, monetizationStatus: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const session = await getSession(request);
    const access = await viewerArtworkAccess(session?.userId ?? null, user.id, user.monetizationStatus);
    const cursorParam = request.nextUrl.searchParams.get('cursor');
    const cursor = cursorParam && /^\d+$/.test(cursorParam) ? parseInt(cursorParam, 10) : null;
    const page = await pageArtworks(access, cursor);

    return NextResponse.json({
      artworks: page.artworks,
      hasMore: page.hasMore,
    });
  } catch (error) {
    console.error('[API /api/users/[identifier]/artworks GET] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch artworks' }, { status: 500 });
  }
}
