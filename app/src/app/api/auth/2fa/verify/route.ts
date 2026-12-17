import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { createToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { verify2FACode, verifyTwoFactorPendingToken } from '@/lib/twoFactor';
import { isSecureRequest } from '@/lib/appUrl';

/**
 * @brief completes login for users with 2fa enabled by checking their submitted code
 * @param request incoming NextRequest with tempToken and 6-digit code
 * @return session cookie and user profile on success
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { code: 'INVALID_BODY', error: 'Invalid request body, JSON expected' },
        { status: 400 }
      );
    }

    const { tempToken, code } = body;
    if (!tempToken || typeof tempToken !== 'string') {
      return NextResponse.json(
        { code: 'TWOFA_SESSION_EXPIRED', error: 'Temporary 2FA authentication token is required' },
        { status: 400 }
      );
    }

    if (!code || typeof code !== 'string') {
      return NextResponse.json(
        { code: 'TWOFA_CODE_REQUIRED', error: 'A 6-digit verification code is required' },
        { status: 400 }
      );
    }

    // check the temporary pending login token
    const pendingSession = await verifyTwoFactorPendingToken(tempToken);
    if (!pendingSession) {
      return NextResponse.json(
        { code: 'TWOFA_SESSION_EXPIRED', error: 'Invalid or expired 2FA session ticket. Please log in again.' },
        { status: 401 }
      );
    }

    // fetch user and their saved 2fa secret
    const user = await prisma.user.findUnique({
      where: { id: pendingSession.userId },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        avatarUrl: true,
        bio: true,
        twoFactorEnabled: true,
        twoFactorSecret: true,
      },
    });

    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return NextResponse.json(
        { code: 'TWOFA_NOT_CONFIGURED', error: 'Two-factor authentication is not configured for this account' },
        { status: 400 }
      );
    }

    // verify submitted 6-digit code
    const isCodeValid = await verify2FACode(code, user.twoFactorSecret);
    if (!isCodeValid) {
      return NextResponse.json(
        { code: 'TWOFA_INVALID_CODE', error: 'Invalid verification code. Please check your authenticator app.' },
        { status: 400 }
      );
    }

    // update presence info
    const now = new Date();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        isOnline: true,
        lastSeenAt: now,
      },
    });

    // mint session token and attach cookie
    const token = await createToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json(
      {
        message: 'Authentication successful',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          avatarUrl: user.avatarUrl,
          bio: user.bio,
          role: user.role,
          isOnline: true,
          lastSeenAt: now,
          twoFactorEnabled: true,
        },
      },
      { status: 200 }
    );

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    console.error('[API 2FA Verify Error]:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Internal server error during 2FA verification' },
      { status: 500 }
    );
  }
}

