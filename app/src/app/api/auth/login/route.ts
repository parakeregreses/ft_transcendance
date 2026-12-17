import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyPassword, createToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { createTwoFactorPendingToken } from '@/lib/twoFactor';
import { isSecureRequest } from '@/lib/appUrl';

/**
 * @brief logs a user in and sets the session cookie (`POST /api/auth/login`)
 * @details if 2fa is enabled, returns a short-lived challenge token instead of the cookie
 * @param request incoming request with identifier (email or username) and password
 * @return 200 with user or 2fa challenge, 400 on missing fields, 401 on bad credentials, 500 on server error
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

    const rawIdentifier = body.identifier ?? body.usernameOrEmail ?? body.username ?? body.email;
    const { password } = body;

    // basic input validation
    if (!rawIdentifier || typeof rawIdentifier !== 'string' || !password || typeof password !== 'string') {
      return NextResponse.json(
        { code: 'MISSING_CREDENTIALS', error: 'Identifier (email/username) and password are required' },
        { status: 400 }
      );
    }

    const cleanIdentifier = rawIdentifier.trim();

    // find user by email or username (case-insensitive)
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: cleanIdentifier, mode: 'insensitive' } },
          { username: { equals: cleanIdentifier, mode: 'insensitive' } },
        ],
      },
    });

    if (!user || !user.password) {
      return NextResponse.json(
        { code: 'INVALID_CREDENTIALS', error: 'Invalid username/email or password' },
        { status: 401 }
      );
    }

    // verify hashed password
    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { code: 'INVALID_CREDENTIALS', error: 'Invalid username/email or password' },
        { status: 401 }
      );
    }

    // 2fa on: send a temp token and ask for the code
    if (user.twoFactorEnabled) {
      const tempToken = await createTwoFactorPendingToken({
        userId: user.id,
        username: user.username,
      });

      return NextResponse.json(
        {
          requires2FA: true,
          tempToken,
          message: 'Two-factor authentication code required',
        },
        { status: 200 }
      );
    }

    // create session token
    const token = await createToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    });

    // mark user online
    await prisma.user.update({
      where: { id: user.id },
      data: {
        isOnline: true,
        lastSeenAt: new Date(),
      },
    });

    // build response and attach session cookie
    const response = NextResponse.json(
      {
        message: 'Login successful',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          avatarUrl: user.avatarUrl,
          bio: user.bio,
          role: user.role,
          isOnline: true,
          lastSeenAt: new Date(),
          twoFactorEnabled: user.twoFactorEnabled,
          createdAt: user.createdAt,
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
    console.error('[API Login Error]:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Internal server error occurred during login' },
      { status: 500 }
    );
  }
}

