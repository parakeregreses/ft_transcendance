import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession, verifyPassword } from '@/lib/auth';
import { verify2FACode } from '@/lib/twoFactor';

/**
 * @brief turns off 2fa for the logged-in user (`POST /api/auth/2fa/disable`)
 * @param request incoming request with code or password
 * @return 200 on success, 400 on invalid input or code, 401 if unauthenticated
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

    const { code, password } = body;
    if (!code && !password) {
      return NextResponse.json(
        { error: 'A verification code or current password is required to disable 2FA' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        password: true,
        twoFactorSecret: true,
        twoFactorEnabled: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return NextResponse.json(
        { error: 'Two-factor authentication is not enabled on this account' },
        { status: 400 }
      );
    }

    let verified = false;

    // check code if given
    if (code && typeof code === 'string') {
      const isCodeValid = await verify2FACode(code, user.twoFactorSecret);
      if (isCodeValid) {
        verified = true;
      }
    }

    // check password if code not verified
    if (!verified && password && typeof password === 'string' && user.password) {
      const isPassValid = await verifyPassword(password, user.password);
      if (isPassValid) {
        verified = true;
      }
    }

    if (!verified) {
      return NextResponse.json(
        { error: 'Invalid verification code or incorrect password' },
        { status: 400 }
      );
    }

    // turn off 2fa and clear secret
    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    return NextResponse.json({
      message: 'Two-factor authentication has been disabled successfully',
      enabled: false,
    });
  } catch (error) {
    console.error('[API 2FA Disable Error]:', error);
    return NextResponse.json(
      { error: 'Internal server error while disabling 2FA' },
      { status: 500 }
    );
  }
}

