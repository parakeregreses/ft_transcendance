import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { isSecureRequest } from '@/lib/appUrl';

/**
 * @brief logs the user out (`POST /api/auth/logout`)
 * @details marks the user offline if the token is valid, then clears the auth cookie
 * @param request incoming request with the auth cookie or bearer token
 * @return 200 always
 */
export async function POST(request: NextRequest) {
  try {
    const token =
      request.cookies.get(AUTH_COOKIE_NAME)?.value ||
      request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

    if (token) {
      const payload = await verifyToken(token);
      if (payload) {
        await prisma.user
          .update({
            where: { id: payload.userId },
            data: {
              isOnline: false,
              lastSeenAt: new Date(),
            },
          })
          .catch(() => {});
      }
    }
  } catch (error) {
    console.error('[API Logout Error]:', error);
  }

  const response = NextResponse.json(
    { message: 'Logged out successfully' },
    { status: 200 }
  );

  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  return response;
}
