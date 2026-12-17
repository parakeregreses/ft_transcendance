import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import {
  DEFAULT_AVATAR_URL,
  saveAvatarBuffer,
  saveAvatarFromDataUri,
  deleteOldAvatarFile,
} from '@/lib/avatar';

/**
 * @brief uploads or updates avatar from form data or base64 data url
 * @param request incoming NextRequest with image data
 * @return json response with new avatar url
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, username: true, avatarUrl: true },
    });

    if (!currentUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const contentType = request.headers.get('content-type') || '';
    let newAvatarUrl: string | undefined;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData().catch(() => null);
      if (!formData) {
        return NextResponse.json({ error: 'Invalid multipart form data' }, { status: 400 });
      }

      const fileEntry = formData.get('file') || formData.get('avatar');
      if (!fileEntry || typeof fileEntry === 'string' || !('arrayBuffer' in fileEntry)) {
        return NextResponse.json(
          { error: 'Image file is required under the "file" or "avatar" form field' },
          { status: 400 }
        );
      }

      const arrayBuffer = await fileEntry.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const saveResult = await saveAvatarBuffer(buffer, currentUser.id);

      if (!saveResult.isValid || !saveResult.avatarUrl) {
        return NextResponse.json(
          { error: saveResult.error || 'Invalid avatar file' },
          { status: 400 }
        );
      }

      newAvatarUrl = saveResult.avatarUrl;
    } else {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object') {
        return NextResponse.json(
          { error: 'Expected JSON payload with "avatar" data URI or multipart/form-data file' },
          { status: 400 }
        );
      }

      const rawAvatar = body.avatar ?? body.avatarData ?? body.avatarUrl;
      if (!rawAvatar || typeof rawAvatar !== 'string') {
        return NextResponse.json(
          { error: 'Avatar data URI (data:image/png;base64,...) is required' },
          { status: 400 }
        );
      }

      const saveResult = await saveAvatarFromDataUri(rawAvatar, currentUser.id);
      if (!saveResult.isValid || !saveResult.avatarUrl) {
        return NextResponse.json(
          { error: saveResult.error || 'Invalid avatar image data' },
          { status: 400 }
        );
      }

      newAvatarUrl = saveResult.avatarUrl;
    }

    // delete previous custom avatar file if one existed
    await deleteOldAvatarFile(currentUser.avatarUrl, [currentUser.id, currentUser.username]);

    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: { avatarUrl: newAvatarUrl },
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        bio: true,
        role: true,
        isOnline: true,
        lastSeenAt: true,
        oauthProvider: true,
        twoFactorEnabled: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        message: 'Avatar updated successfully',
        avatarUrl: updatedUser.avatarUrl,
        user: updatedUser,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[API /api/users/me/avatar POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to upload avatar' },
      { status: 500 }
    );
  }
}

/**
 * @brief resets avatar back to the default image
 * @param request incoming NextRequest
 * @return json response with default avatar url
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, username: true, avatarUrl: true },
    });

    if (!currentUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // clean up custom file if present
    await deleteOldAvatarFile(currentUser.avatarUrl, [currentUser.id, currentUser.username]);

    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: { avatarUrl: DEFAULT_AVATAR_URL },
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        bio: true,
        role: true,
        isOnline: true,
        lastSeenAt: true,
        oauthProvider: true,
        twoFactorEnabled: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        message: 'Avatar reset to default',
        avatarUrl: updatedUser.avatarUrl,
        user: updatedUser,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[API /api/users/me/avatar DELETE] Error:', error);
    return NextResponse.json(
      { error: 'Failed to reset avatar' },
      { status: 500 }
    );
  }
}

