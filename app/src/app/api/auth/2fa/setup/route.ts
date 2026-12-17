import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { generate2FASecret, generate2FAURI, generate2FAQRCode } from '@/lib/twoFactor';

/**
 * @brief generates a new 2fa secret and qr code for the user to scan
 * @param request incoming NextRequest from authenticated user
 * @return json with secret, uri and qr code data url
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, username: true, twoFactorEnabled: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.twoFactorEnabled) {
      return NextResponse.json(
        { error: 'Two-factor authentication is already enabled for this account' },
        { status: 400 }
      );
    }

    // generate fresh secret and qr code
    const secret = generate2FASecret();
    const otpauthUrl = generate2FAURI(user.username, secret);
    const qrCodeUrl = await generate2FAQRCode(otpauthUrl);

    // stash secret in db, activation happens after verification
    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorSecret: secret },
    });

    return NextResponse.json({
      secret,
      otpauthUrl,
      qrCodeUrl,
      message: 'Scan the QR code with your authenticator app (Google Authenticator, Authy, etc.) and submit a 6-digit code to /api/auth/2fa/enable to activate.',
    });
  } catch (error) {
    console.error('[API 2FA Setup Error]:', error);
    return NextResponse.json(
      { error: 'Internal server error during 2FA setup' },
      { status: 500 }
    );
  }
}

