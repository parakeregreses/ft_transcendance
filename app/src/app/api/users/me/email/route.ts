import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession, createEmailChangeToken } from '@/lib/auth';
import { validateEmail } from '@/lib/validation';
import { sendEmailChangeConfirmationEmail } from '@/lib/email';
import { getAppOrigin } from '@/lib/appUrl';

/**
 * @brief requests an email change for the authenticated user
 * @details dispatches a confirmation email containing a signed token to the new address
 * @param request incoming NextRequest with `email` or `newEmail`
 * @return 200 on success, 400 on invalid input, 401 if unauthenticated, 409 if email taken
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(request);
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

    const rawEmail = body.newEmail ?? body.email;
    if (!rawEmail) {
      return NextResponse.json(
        { error: 'New email address is required' },
        { status: 400 }
      );
    }

    const emailVal = validateEmail(rawEmail);
    if (!emailVal.isValid) {
      return NextResponse.json({ error: emailVal.error }, { status: 400 });
    }

    const cleanEmail = emailVal.sanitized!;

    // retrieve user from db
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        username: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // check if new email is identical to current email
    if (user.email.toLowerCase() === cleanEmail.toLowerCase()) {
      return NextResponse.json(
        { error: 'New email must be different from current email' },
        { status: 400 }
      );
    }

    // check if another account already uses this email
    const existingUser = await prisma.user.findFirst({
      where: {
        email: { equals: cleanEmail, mode: 'insensitive' },
        NOT: { id: user.id },
      },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Email address is already in use by another account' },
        { status: 409 }
      );
    }

    // generate signed token for email change (valid for 60 minutes)
    const expiresInMinutes = 60;
    const token = await createEmailChangeToken({
      userId: user.id,
      newEmail: cleanEmail,
      currentEmail: user.email,
      expiresInMinutes,
    });

    // construct confirmation url
    const confirmUrl = `${getAppOrigin(request)}/api/users/me/email/confirm?token=${encodeURIComponent(token)}`;

    // send confirmation email to the new address
    sendEmailChangeConfirmationEmail({
      newEmail: cleanEmail,
      username: user.username,
      confirmUrl,
      expiresInMinutes,
    }).catch((err) => {
      console.error('[Email Change Confirmation Error]:', err);
    });

    return NextResponse.json(
      {
        message: 'A confirmation link has been sent to your new email address. Please click the link to confirm this change.',
        newEmail: cleanEmail,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[API /api/users/me/email PATCH] Error:', error);
    return NextResponse.json(
      { error: 'Failed to process email change request', details: error?.message },
      { status: 500 }
    );
  }
}
