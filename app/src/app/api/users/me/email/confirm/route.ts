import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyEmailChangeToken, createToken, verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sendEmailChangedNotificationEmail } from '@/lib/email';
import { getAppOrigin, isSecureRequest } from '@/lib/appUrl';

/**
 * @brief handles verification and database update for an email change request
 * @param token the signed email change token
 * @param request incoming NextRequest
 */
async function processEmailConfirmation(token: string | null, request: NextRequest) {
  const appOrigin = getAppOrigin(request);
  const isJsonPreferred =
    request.headers.get('accept')?.includes('application/json') ||
    request.headers.get('content-type')?.includes('application/json');

  if (!token || typeof token !== 'string') {
    if (!isJsonPreferred && request.method === 'GET') {
      const url = new URL('/verify-email?error=missing_token', appOrigin);
      return NextResponse.redirect(url);
    }
    return NextResponse.json({ code: 'VERIFY_LINK_INVALID', error: 'Verification token is required' }, { status: 400 });
  }

  // verify token signature, purpose, and expiration
  const payload = await verifyEmailChangeToken(token);
  if (!payload) {
    if (!isJsonPreferred && request.method === 'GET') {
      const url = new URL('/verify-email?error=invalid_or_expired_token', appOrigin);
      return NextResponse.redirect(url);
    }
    return NextResponse.json(
      { code: 'VERIFY_LINK_INVALID', error: 'Verification link is invalid or has expired' },
      { status: 400 }
    );
  }

  // fetch user from database
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
    },
  });

  if (!user) {
    if (!isJsonPreferred && request.method === 'GET') {
      const url = new URL('/verify-email?error=user_not_found', appOrigin);
      return NextResponse.redirect(url);
    }
    return NextResponse.json({ code: 'USER_NOT_FOUND', error: 'User account not found' }, { status: 404 });
  }

  // verify that the current email still matches the email when token was issued
  // this prevents reusing tokens or race conditions
  if (user.email.toLowerCase() !== payload.currentEmail.toLowerCase()) {
    if (!isJsonPreferred && request.method === 'GET') {
      const url = new URL('/verify-email?error=already_used', appOrigin);
      return NextResponse.redirect(url);
    }
    return NextResponse.json(
      { code: 'VERIFY_LINK_USED', error: 'This confirmation link has already been used or is no longer valid' },
      { status: 400 }
    );
  }

  // ensure the new email address was not taken by another user in the interim
  const collision = await prisma.user.findFirst({
    where: {
      email: { equals: payload.newEmail, mode: 'insensitive' },
      NOT: { id: user.id },
    },
  });

  if (collision) {
    if (!isJsonPreferred && request.method === 'GET') {
      const url = new URL('/verify-email?error=email_taken', appOrigin);
      return NextResponse.redirect(url);
    }
    return NextResponse.json(
      { code: 'EMAIL_TAKEN', error: 'This email address has already been claimed by another account' },
      { status: 409 }
    );
  }

  // update the email in the database
  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      email: payload.newEmail,
    },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      updatedAt: true,
    },
  });

  // notify old email of this security-sensitive change
  sendEmailChangedNotificationEmail({
    oldEmail: payload.currentEmail,
    newEmail: payload.newEmail,
    username: user.username,
  }).catch((err) => {
    console.error('[Email Change Notice Error]:', err);
  });

  // if the requesting client currently holds an active session for this user, refresh cookie
  const activeSessionToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  let refreshedToken: string | null = null;
  if (activeSessionToken) {
    const session = await verifyToken(activeSessionToken);
    if (session && session.userId === user.id) {
      refreshedToken = await createToken({
        userId: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
      });
    }
  }

  // if opened via browser link
  if (!isJsonPreferred && request.method === 'GET') {
    const successUrl = new URL(
      `/verify-email?status=success&email=${encodeURIComponent(payload.newEmail)}`,
      appOrigin
    );
    const response = NextResponse.redirect(successUrl);
    if (refreshedToken) {
      response.cookies.set({
        name: AUTH_COOKIE_NAME,
        value: refreshedToken,
        httpOnly: true,
        secure: isSecureRequest(request),
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    }
    return response;
  }

  // json response for api calls
  const response = NextResponse.json(
    {
      message: 'Email address updated successfully',
      email: updatedUser.email,
      user: updatedUser,
    },
    { status: 200 }
  );

  if (refreshedToken) {
    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: refreshedToken,
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  return response;
}

/**
 * @brief GET /api/users/me/email/confirm?token=...
 * @details verifies email change token and updates user email in database
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');
    return await processEmailConfirmation(token, request);
  } catch (error: any) {
    console.error('[API /api/users/me/email/confirm GET] Error:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Failed to confirm email change', details: error?.message },
      { status: 500 }
    );
  }
}

/**
 * @brief POST /api/users/me/email/confirm
 * @details JSON-based confirmation endpoint accepting { token }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const token = body?.token || new URL(request.url).searchParams.get('token');
    return await processEmailConfirmation(token, request);
  } catch (error: any) {
    console.error('[API /api/users/me/email/confirm POST] Error:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Failed to confirm email change', details: error?.message },
      { status: 500 }
    );
  }
}
