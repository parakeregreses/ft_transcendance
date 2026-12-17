import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyPasswordResetToken, hashPassword } from '@/lib/auth';
import { sendPasswordChangedEmail } from '@/lib/email';
import { validatePassword } from '@/lib/validation';

/**
 * @brief updates user password using an unexpired reset token
 * @param request incoming NextRequest with token and newPassword
 * @return json response indicating success or error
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

    const { token, newPassword } = body;

    if (!token || typeof token !== 'string') {
      return NextResponse.json(
        { code: 'RESET_LINK_INVALID', error: 'Password reset token is required' },
        { status: 400 }
      );
    }

    const passVal = validatePassword(newPassword);
    if (!passVal.isValid) {
      return NextResponse.json({ code: passVal.code, error: passVal.error }, { status: 400 });
    }

    // verify token signature and expiration
    const resetPayload = await verifyPasswordResetToken(token);
    if (!resetPayload) {
      return NextResponse.json(
        { code: 'RESET_LINK_INVALID', error: 'Password reset token is invalid or has expired' },
        { status: 400 }
      );
    }

    // fetch user from database
    const user = await prisma.user.findUnique({
      where: { id: resetPayload.userId },
      select: {
        id: true,
        email: true,
        username: true,
        password: true,
      },
    });

    if (!user) {
      return NextResponse.json({ code: 'USER_NOT_FOUND', error: 'User account not found' }, { status: 404 });
    }

    // prevent password from matching username or email
    const contextPassVal = validatePassword(newPassword, { username: user.username, email: user.email });
    if (!contextPassVal.isValid) {
      return NextResponse.json({ code: contextPassVal.code, error: contextPassVal.error }, { status: 400 });
    }

    // ensure password has not already changed since token was issued
    const currentSnippet = user.password ? user.password.slice(-10) : 'none';
    if (resetPayload.passwordHashSnippet !== currentSnippet) {
      return NextResponse.json(
        { code: 'RESET_LINK_USED', error: 'This reset link has already been used. Please request a new one.' },
        { status: 400 }
      );
    }

    // hash new password
    const newPasswordHash = await hashPassword(newPassword);

    // update password in database
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: newPasswordHash,
      },
    });

    // send security notification email
    sendPasswordChangedEmail({
      email: user.email,
      username: user.username,
    }).catch((err) => {
      console.error('[Reset Confirmation Email Error]:', err);
    });

    return NextResponse.json(
      { message: 'Password has been successfully reset. You may now log in with your new password.' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[API /api/auth/reset-password POST] Error:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Failed to reset password', details: error?.message },
      { status: 500 }
    );
  }
}
