import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import stripe, { isOnboardingSubmitted } from '@/lib/stripe';
import { stripeConnectUrls, stripeReturnPage } from '@/lib/stripeReturn';

/**
 * @brief Starts Stripe Connect onboarding, or reactivates monetization when charges are already enabled.
 * @route POST /api/stripe/connect
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const returnPage = stripeReturnPage(body?.returnTo);

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        stripeAccountId: true,
        stripeChargesEnabled: true,
      },
    });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.stripeChargesEnabled) {
      await prisma.user.update({
        where: { id: user.id },
        data: { monetizationStatus: 'ACTIVE' },
      });
      return NextResponse.json({ status: 'ACTIVE' });
    }

    let accountId = user.stripeAccountId;
    if (!accountId) {
      const token = await stripe.v2.core.accountTokens.create({
        contact_email: user.email,
        identity: { entity_type: 'individual' },
      });

      const account = await stripe.v2.core.accounts.create({
        account_token: token.id,
        dashboard: 'express',
        identity: { country: 'fr' },
        defaults: {
          responsibilities: {
            fees_collector: 'stripe',
            losses_collector: 'stripe',
          },
        },
        configuration: {
          merchant: {
            capabilities: {
              card_payments: { requested: true },
            },
          },
        },
      });
      accountId = account.id;
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeAccountId: accountId },
      });
    }

    if (await isOnboardingSubmitted(accountId)) {
      return NextResponse.json({ status: 'PENDING' });
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL;
    const link = await stripe.accountLinks.create({
      account: accountId,
      type: 'account_onboarding',
      ...stripeConnectUrls(origin || '', returnPage),
    });

    return NextResponse.json({ url: link.url });
  } catch (error: any) {
    console.error('[API /api/stripe/connect POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to start Stripe Connect', details: error?.message },
      { status: 500 }
    );
  }
}