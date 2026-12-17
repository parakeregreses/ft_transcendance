import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import stripe from '@/lib/stripe';

/**
 * @brief Stops the next renewal. Access lasts until currentPeriodEnd.
 * @details Does not delete the Subscription row. The flag is saved as soon as Stripe accepts.
 * @route POST /api/stripe/cancel
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    if (!username) {
      return NextResponse.json({ error: 'Username required' }, { status: 400 });
    }

    const artist = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true, stripeAccountId: true },
    });
    if (!artist?.stripeAccountId) {
      return NextResponse.json({ error: 'Artist not found' }, { status: 404 });
    }

    const subscription = await prisma.subscription.findUnique({
      where: {
        subscriberId_subscribeeId: {
          subscriberId: session.userId,
          subscribeeId: artist.id,
        },
      },
      select: { stripeSubscriptionId: true, currentPeriodEnd: true },
    });
    if (!subscription?.stripeSubscriptionId || subscription.currentPeriodEnd.getTime() <= Date.now()) {
      return NextResponse.json({ error: 'No active subscription' }, { status: 404 });
    }

    await stripe.subscriptions.update(
      subscription.stripeSubscriptionId,
      { cancel_at_period_end: true },
      { stripeAccount: artist.stripeAccountId }
    );

    await prisma.subscription.update({
      where: {
        subscriberId_subscribeeId: {
          subscriberId: session.userId,
          subscribeeId: artist.id,
        },
      },
      data: { cancelAtPeriodEnd: true },
    });

    return NextResponse.json({ status: 'CANCELING' });
  } catch (error: any) {
    console.error('[API /api/stripe/cancel POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to stop renewal', details: error?.message },
      { status: 500 }
    );
  }
}
