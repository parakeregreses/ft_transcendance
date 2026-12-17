import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

/**
 * @brief Turns the current user's monetization off. Premium flags and the Stripe account stay stored.
 * @route POST /api/stripe/public
 */
export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: session.userId },
    data: { monetizationStatus: 'OFF' },
  });

  return NextResponse.json({ status: 'OFF' });
}