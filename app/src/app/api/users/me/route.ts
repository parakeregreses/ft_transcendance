import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken, createToken, createEmailChangeToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { validateUsername, validateEmail, validateImageUrl, sanitizeText, containsProhibitedContent } from '@/lib/validation';
import { DEFAULT_AVATAR_URL, saveAvatarFromDataUri, deleteOldAvatarFile } from '@/lib/avatar';
import { sendEmailChangeConfirmationEmail } from '@/lib/email';
import { getAppOrigin, isSecureRequest } from '@/lib/appUrl';
import { BIO_MAX_LENGTH } from '@/lib/limits';

/**
 * @brief extracts and verifies auth token from cookie or header
 * @param request incoming NextRequest
 * @return decoded token payload or null
 */
async function getAuthenticatedUser(request: NextRequest) {
  const token =
    request.cookies.get(AUTH_COOKIE_NAME)?.value ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (!token) return null;
  return verifyToken(token);
}

/**
 * @brief retrieves current user private profile
 * @param request incoming NextRequest
 * @return user profile object
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getAuthenticatedUser(request);
    if (!payload) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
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

    if (!user) {
      const response = NextResponse.json({ error: 'User not found' }, { status: 404 });
      response.cookies.set({
        name: AUTH_COOKIE_NAME,
        value: '',
        path: '/',
        maxAge: 0,
      });
      return response;
    }

    return NextResponse.json({ user });
  } catch (error: any) {
    console.error('[API /api/users/me GET] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error?.message },
      { status: 500 }
    );
  }
}

/**
 * @brief updates current user profile fields
 * @param request incoming NextRequest with username, bio, or avatarUrl
 * @return updated user profile
 */
export async function PATCH(request: NextRequest) {
  try {
    const payload = await getAuthenticatedUser(request);
    if (!payload) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Invalid request body, JSON expected' },
        { status: 400 }
      );
    }

    const { username, bio, avatarUrl, email, newEmail } = body;
    const targetEmail = newEmail ?? email;

    // require at least one updatable field
    if (username === undefined && bio === undefined && avatarUrl === undefined && targetEmail === undefined) {
      return NextResponse.json(
        { error: 'At least one field (username, bio, avatarUrl, email) must be provided' },
        { status: 400 }
      );
    }

    let emailChangeRequested = false;
    let cleanEmail: string | null = null;

    // handle email change request if provided
    if (targetEmail !== undefined) {
      const emailVal = validateEmail(targetEmail);
      if (!emailVal.isValid) {
        return NextResponse.json({ error: emailVal.error }, { status: 400 });
      }
      cleanEmail = emailVal.sanitized!;

      const currentUser = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, email: true, username: true },
      });

      if (!currentUser) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }

      if (currentUser.email.toLowerCase() === cleanEmail.toLowerCase()) {
        return NextResponse.json(
          { error: 'New email must be different from current email' },
          { status: 400 }
        );
      }

      const existingUser = await prisma.user.findFirst({
        where: {
          email: { equals: cleanEmail, mode: 'insensitive' },
          NOT: { id: payload.userId },
        },
      });

      if (existingUser) {
        return NextResponse.json(
          { error: 'Email address is already in use by another account' },
          { status: 409 }
        );
      }

      const expiresInMinutes = 60;
      const token = await createEmailChangeToken({
        userId: currentUser.id,
        newEmail: cleanEmail,
        currentEmail: currentUser.email,
        expiresInMinutes,
      });

      const confirmUrl = `${getAppOrigin(request)}/api/users/me/email/confirm?token=${encodeURIComponent(token)}`;

      sendEmailChangeConfirmationEmail({
        newEmail: cleanEmail,
        username: currentUser.username,
        confirmUrl,
        expiresInMinutes,
      }).catch((err) => {
        console.error('[Email Change Confirmation Error]:', err);
      });

      emailChangeRequested = true;

      // if only email was submitted, return early without unnecessary DB update
      if (username === undefined && bio === undefined && avatarUrl === undefined) {
        return NextResponse.json({
          message: 'A confirmation link has been sent to your new email address. Please click the link to confirm this change.',
          newEmail: cleanEmail,
          emailChangePending: true,
        });
      }
    }

    const updateData: {
      username?: string;
      bio?: string | null;
      avatarUrl?: string;
    } = {};

    let usernameChanged = false;

    // validate username and check for collisions
    if (username !== undefined) {
      const userVal = validateUsername(username);
      if (!userVal.isValid) {
        return NextResponse.json({ error: userVal.error }, { status: 400 });
      }
      const cleanUsername = userVal.sanitized!;

      const existingUser = await prisma.user.findFirst({
        where: {
          username: { equals: cleanUsername, mode: 'insensitive' },
          NOT: { id: payload.userId },
        },
      });

      if (existingUser) {
        return NextResponse.json(
          { error: `Username "${cleanUsername}" is already taken` },
          { status: 409 }
        );
      }

      updateData.username = cleanUsername;
      if (cleanUsername !== payload.username) {
        usernameChanged = true;
      }
    }

    // validate and sanitize bio
    if (bio !== undefined) {
      if (bio !== null && typeof bio !== 'string') {
        return NextResponse.json({ error: 'Bio must be a string or null' }, { status: 400 });
      }

      if (typeof bio === 'string') {
        const cleanBio = sanitizeText(bio, BIO_MAX_LENGTH);
        const bioCheck = containsProhibitedContent(cleanBio);
        if (bioCheck.hasProhibited) {
          return NextResponse.json(
            { error: 'Bio contains inappropriate or prohibited language' },
            { status: 400 }
          );
        }
        updateData.bio = cleanBio;
      } else {
        updateData.bio = null;
      }
    }

    // handle avatar url or uploaded base64 data
    if (avatarUrl !== undefined) {
      if (avatarUrl !== null && typeof avatarUrl !== 'string') {
        return NextResponse.json({ error: 'Avatar URL must be a string or null' }, { status: 400 });
      }

      const trimmedAvatar = avatarUrl?.trim() || '';

      if (!trimmedAvatar) {
        updateData.avatarUrl = DEFAULT_AVATAR_URL;
      } else if (/^data:/i.test(trimmedAvatar)) {
        const currentUser = await prisma.user.findUnique({
          where: { id: payload.userId },
          select: { username: true, avatarUrl: true },
        });
        const saveResult = await saveAvatarFromDataUri(trimmedAvatar, payload.userId);
        if (!saveResult.isValid || !saveResult.avatarUrl) {
          return NextResponse.json(
            { error: saveResult.error || 'Invalid avatar image data' },
            { status: 400 }
          );
        }
        await deleteOldAvatarFile(currentUser?.avatarUrl, [payload.userId, currentUser?.username]);
        updateData.avatarUrl = saveResult.avatarUrl;
      } else {
        const avatarCheck = validateImageUrl(trimmedAvatar, { allowDataUri: false });
        if (!avatarCheck.isValid || !avatarCheck.sanitized) {
          return NextResponse.json(
            { error: avatarCheck.error || 'Invalid avatar URL' },
            { status: 400 }
          );
        }
        if (avatarCheck.sanitized.startsWith('/uploads/')) {
          return NextResponse.json(
            { error: 'Cannot reference uploaded files directly by URL' },
            { status: 400 }
          );
        }
        updateData.avatarUrl = avatarCheck.sanitized;
      }
    }

    // apply updates in db
    const updatedUser = await prisma.user.update({
      where: { id: payload.userId },
      data: updateData,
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

    const response = NextResponse.json({
      message: emailChangeRequested
        ? 'Profile updated successfully. A confirmation link has been sent to your new email address to complete the email change.'
        : 'Profile updated successfully',
      user: updatedUser,
      ...(emailChangeRequested ? { emailChangePending: true, newEmail: cleanEmail } : {}),
    });

    // refresh session token if username changed
    if (usernameChanged) {
      const newToken = await createToken({
        userId: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
      });

      response.cookies.set({
        name: AUTH_COOKIE_NAME,
        value: newToken,
        httpOnly: true,
        secure: isSecureRequest(request),
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (error: any) {
    console.error('[API /api/users/me PATCH] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update profile', details: error?.message },
      { status: 500 }
    );
  }
}
