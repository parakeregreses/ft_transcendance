import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

/**
 * @brief revokes and deletes an API key (owner or admin)
 * @param request incoming NextRequest
 * @param params route params containing key id
 * @return json response confirming revocation
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    if (isNaN(id)) {
      return NextResponse.json({ error: 'Invalid API key ID' }, { status: 400 });
    }

    const existingKey = await prisma.apiKey.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!existingKey) {
      return NextResponse.json({ error: 'API key not found' }, { status: 404 });
    }

    // verify ownership or admin role
    const currentUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { role: true },
    });

    if (existingKey.userId !== session.userId && currentUser?.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden: You can only revoke your own API keys' },
        { status: 403 }
      );
    }

    await prisma.apiKey.delete({
      where: { id },
    });

    return NextResponse.json(
      {
        message: 'API key revoked successfully',
        id,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[API /api/keys/[id] DELETE] Error:', error);
    return NextResponse.json(
      { error: 'Failed to revoke API key' },
      { status: 500 }
    );
  }
}

