import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken, verifyPassword, hashPassword, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sendPasswordChangedEmail } from '@/lib/email';
import { validatePassword } from '@/lib/validation';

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
 * @brief changes password for the currently logged in user
 * @param request incoming NextRequest with currentPassword and newPassword
 * @return json response indicating success or error
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getAuthenticatedUser(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Invalid request body, JSON expected' },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword } = body;

    // validate new password
    const passVal = validatePassword(newPassword, {
      username: session.username,
      email: session.email,
    });
    if (!passVal.isValid) {
      return NextResponse.json({ error: passVal.error }, { status: 400 });
    }

    // fetch user record
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        username: true,
        password: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // check existing password if user has one set
    if (user.password) {
      if (!currentPassword || typeof currentPassword !== 'string') {
        return NextResponse.json(
          { error: 'Current password is required to change password' },
          { status: 400 }
        );
      }

      const isCurrentValid = await verifyPassword(currentPassword, user.password);
      if (!isCurrentValid) {
        return NextResponse.json(
          { error: 'Current password is incorrect' },
          { status: 400 }
        );
      }

      // make sure new password differs from current one
      const isSamePassword = await verifyPassword(newPassword, user.password);
      if (isSamePassword) {
        return NextResponse.json(
          { error: 'New password must be different from current password' },
          { status: 400 }
        );
      }
    }

    // hash new password
    const newPasswordHash = await hashPassword(newPassword);

    // save updated password
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: newPasswordHash,
      },
    });

    // notify user via email
    sendPasswordChangedEmail({
      email: user.email,
      username: user.username,
    }).catch((err) => {
      console.error('[Email Notification Error]:', err);
    });

    return NextResponse.json(
      { message: 'Password updated successfully' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[API /api/users/me/password PATCH] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update password', details: error?.message },
      { status: 500 }
    );
  }
}
