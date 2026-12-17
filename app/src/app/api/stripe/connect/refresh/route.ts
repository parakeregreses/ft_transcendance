import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import stripe, { isOnboardingSubmitted } from '@/lib/stripe';
import { stripeConnectUrls, stripeReturnPage } from '@/lib/stripeReturn';
import { getAppOrigin } from '@/lib/appUrl';

/**
 * @brief Stripe sends the user here when an onboarding link expires. A fresh link is created for the same return page.
 * @route GET /api/stripe/connect/refresh?to=gallery|settings
 */
export async function GET(request: NextRequest) {
  const appOrigin = getAppOrigin(request);
  const returnPage = stripeReturnPage(request.nextUrl.searchParams.get('to'));
  const back = new URL(`/${returnPage}`, appOrigin);

  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.redirect(new URL('/login', appOrigin));
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { stripeAccountId: true, stripeChargesEnabled: true },
    });
    if (!user?.stripeAccountId || user.stripeChargesEnabled) {
      return NextResponse.redirect(back);
    }
    if (await isOnboardingSubmitted(user.stripeAccountId)) {
      return NextResponse.redirect(back);
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL;
    const link = await stripe.accountLinks.create({
      account: user.stripeAccountId,
      type: 'account_onboarding',
      ...stripeConnectUrls(origin || '', returnPage),
    });
    return NextResponse.redirect(link.url);
  } catch (error) {
    console.error('[API /api/stripe/connect/refresh GET] Error:', error);
    return NextResponse.redirect(back);
  }
}
