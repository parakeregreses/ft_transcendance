import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
  // The installed SDK types only list endive. Connect account creation still
  // needs the previous version, which Stripe accepts at runtime.
  apiVersion: '2026-09-30.preview' as Stripe.LatestApiVersion,
});

export default stripe;

export async function isOnboardingSubmitted(accountId: string): Promise<boolean> {
  const account = await stripe.accounts.retrieve(accountId);
  if (account.charges_enabled) return true;
  const due = [
    ...(account.requirements?.currently_due ?? []),
    ...(account.requirements?.past_due ?? []),
  ];
  if (due.length > 0) return false;
  const pending = account.requirements?.pending_verification ?? [];
  return Boolean(account.details_submitted || pending.length > 0);
}

type PaidSubscription = {
  subscriptionId: string;
  stripeAccountId: string;
};

function isAlreadyGone(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    (error as { code?: string }).code === 'resource_missing'
  );
}

async function cancelNow(subscriptionId: string, stripeAccountId: string) {
  try {
    await stripe.subscriptions.cancel(subscriptionId, {}, { stripeAccount: stripeAccountId });
  } catch (error) {
    if (!isAlreadyGone(error)) throw error;
  }
}

async function cancelAllOnAccount(stripeAccountId: string) {
  let startingAfter: string | undefined;
  do {
    let page;
    try {
      page = await stripe.subscriptions.list(
        { status: 'all', limit: 100, starting_after: startingAfter },
        { stripeAccount: stripeAccountId }
      );
    } catch (error) {
      if (isAlreadyGone(error)) return;
      throw error;
    }
    for (const subscription of page.data) {
      if (subscription.status === 'canceled' || subscription.status === 'incomplete_expired') continue;
      await cancelNow(subscription.id, stripeAccountId);
    }
    startingAfter = page.has_more ? page.data.at(-1)?.id : undefined;
  } while (startingAfter);
}

/**
 * @brief Cancels this user's payments and deletes their connected account before the database row goes away.
 * @details A missing Stripe record is ignored. Any other Stripe refusal is thrown so the caller keeps the user.
 */
export async function closeUserOnStripe(input: {
  stripeAccountId: string | null;
  paidSubscriptions: PaidSubscription[];
}) {
  for (const subscription of input.paidSubscriptions) {
    await cancelNow(subscription.subscriptionId, subscription.stripeAccountId);
  }
  if (!input.stripeAccountId) return;

  await cancelAllOnAccount(input.stripeAccountId);
  try {
    await stripe.accounts.del(input.stripeAccountId);
  } catch (error) {
    if (!isAlreadyGone(error)) throw error;
  }
}

export async function hasActiveSubscription(
  stripeAccountId: string,
  subscriberId: number,
  subscribeeId: number
): Promise<boolean> {
  const list = await stripe.subscriptions.list(
    { status: 'active', limit: 100 },
    { stripeAccount: stripeAccountId }
  );
  const subscriber = String(subscriberId);
  const subscribee = String(subscribeeId);
  return list.data.some(
    (sub) => sub.metadata.subscriberId === subscriber && sub.metadata.subscribeeId === subscribee
  );
}
