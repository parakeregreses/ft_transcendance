import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';

/**
 * @brief returns the profile of the logged in user (`GET /api/auth/me`)
 * @param request incoming request with the auth cookie
 * @return 200 with user, 401 if not logged in or session expired, 404 if user is gone, 500 on server error
 */
export async function GET(request: NextRequest) {
  try {
    // read session cookie
    const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // check token
    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
    }

    // fetch profile without password
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        bio: true,
        role: true,
        oauthProvider: true,
        twoFactorEnabled: true,
        createdAt: true,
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

    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    console.error('[API Me Error]:', error);
    return NextResponse.json(
      { error: 'Internal server error while verifying session' },
      { status: 500 }
    );
  }
}
