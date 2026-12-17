import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import stripe, { hasActiveSubscription } from '@/lib/stripe';

/**
 * @brief Opens a Stripe Checkout subscription for one visitor and one artist.
 * @details Does not write a Subscription row. The webhook does that after payment.
 * @route POST /api/stripe/subscribe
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

    const viewer = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, email: true },
    });
    if (!viewer) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const artist = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: {
        id: true,
        username: true,
        monetizationStatus: true,
        stripeAccountId: true,
        stripeChargesEnabled: true,
      },
    });
    if (!artist) {
      return NextResponse.json({ error: 'Artist not found' }, { status: 404 });
    }
    if (artist.id === viewer.id) {
      return NextResponse.json({ error: 'You cannot subscribe to yourself' }, { status: 400 });
    }
    if (
      artist.monetizationStatus !== 'ACTIVE' ||
      !artist.stripeAccountId ||
      !artist.stripeChargesEnabled
    ) {
      return NextResponse.json({ error: 'This account is not paid' }, { status: 400 });
    }

    const existing = await prisma.subscription.findUnique({
      where: {
        subscriberId_subscribeeId: {
          subscriberId: viewer.id,
          subscribeeId: artist.id,
        },
      },
      select: { currentPeriodEnd: true },
    });
    if (existing && existing.currentPeriodEnd.getTime() > Date.now()) {
      return NextResponse.json({ error: 'Already subscribed' }, { status: 409 });
    }

    if (await hasActiveSubscription(artist.stripeAccountId, viewer.id, artist.id)) {
      return NextResponse.json({ status: 'PENDING' });
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL;
    const checkout = await stripe.checkout.sessions.create(
      {
        mode: 'subscription',
        customer_email: viewer.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'eur',
              unit_amount: 500,
              recurring: { interval: 'month' },
              product_data: { name: `Premium access to ${artist.username}` },
            },
          },
        ],
        metadata: {
          subscriberId: String(viewer.id),
          subscribeeId: String(artist.id),
        },
        subscription_data: {
          metadata: {
            subscriberId: String(viewer.id),
            subscribeeId: String(artist.id),
          },
        },
        success_url: `${origin}/user/${artist.username}?checkout=success`,
        cancel_url: `${origin}/user/${artist.username}`,
      },
      { stripeAccount: artist.stripeAccountId }
    );

    return NextResponse.json({ url: checkout.url });
  } catch (error: any) {
    console.error('[API /api/stripe/subscribe POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to start checkout', details: error?.message },
      { status: 500 }
    );
  }
}
