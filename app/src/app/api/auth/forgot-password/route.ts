import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { createPasswordResetToken } from '@/lib/auth';
import { sendPasswordResetEmail } from '@/lib/email';
import { validateEmail } from '@/lib/validation';
import { apiError } from '@/lib/api-codes';
import { getAppOrigin } from '@/lib/appUrl';

/**
 * @brief sends a password reset link to the given email (`POST /api/auth/forgot-password`)
 * @details always answers with the same message so nobody can probe which emails exist
 * @param request incoming request with email
 * @return 200 with neutral message, 400 on bad body or email, 500 on server error
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return apiError('INVALID_BODY', 400);
    }

    const { email } = body;
    const emailVal = validateEmail(email);
    if (!emailVal.isValid) {
      return apiError('INVALID_EMAIL', 400);
    }

    const cleanEmail = emailVal.sanitized!;

    // look up user by email
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: {
        id: true,
        email: true,
        username: true,
        password: true,
      },
    });

    // user exists, create token and send email
    if (user) {
      console.log(`[Forgot Password] User found: ${user.username} (${user.email}). Generating reset token...`);
      const expiresInMinutes = 15;
      const resetToken = await createPasswordResetToken({
        userId: user.id,
        email: user.email,
        currentPasswordHash: user.password,
        expiresInMinutes,
      });

      // build reset url from configured public origin or proxy headers
      const resetUrl = `${getAppOrigin(request)}/reset-password?token=${encodeURIComponent(resetToken)}`;

      // send email without waiting for it
      sendPasswordResetEmail({
        email: user.email,
        username: user.username,
        resetUrl,
        expiresInMinutes,
      }).catch((err) => {
        console.error('[Forgot Password Email Error]:', err);
      });
    } else {
      console.warn(`[Forgot Password] No account found with email "${cleanEmail}". No email dispatched.`);
    }

    // same answer either way so emails can't be guessed
    return NextResponse.json(
      {
        message: 'If an account associated with this email exists, a password reset link has been dispatched.',
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[API /api/auth/forgot-password POST] Error:', error);
    return apiError('SERVER_ERROR', 500);
  }
}
