import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { verify2FACode } from '@/lib/twoFactor';

/**
 * @brief activates 2fa for the current user once the code checks out
 * @param request incoming NextRequest with verification code
 * @return json response indicating success or error
 */
export async function POST(request: NextRequest) {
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

    const { code } = body;
    if (!code || typeof code !== 'string') {
      return NextResponse.json(
        { error: 'A 6-digit verification code is required' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, twoFactorSecret: true, twoFactorEnabled: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.twoFactorEnabled) {
      return NextResponse.json(
        { error: 'Two-factor authentication is already enabled' },
        { status: 400 }
      );
    }

    if (!user.twoFactorSecret) {
      return NextResponse.json(
        { error: '2FA setup has not been initiated. Call /api/auth/2fa/setup first.' },
        { status: 400 }
      );
    }

    // verify submitted code against pending secret
    const isValid = await verify2FACode(code, user.twoFactorSecret);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid verification code. Please check your authenticator app and try again.' },
        { status: 400 }
      );
    }

    // enable 2fa on the user record
    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: true },
    });

    return NextResponse.json({
      message: 'Two-factor authentication has been successfully enabled',
      enabled: true,
    });
  } catch (error) {
    console.error('[API 2FA Enable Error]:', error);
    return NextResponse.json(
      { error: 'Internal server error while enabling 2FA' },
      { status: 500 }
    );
  }
}

