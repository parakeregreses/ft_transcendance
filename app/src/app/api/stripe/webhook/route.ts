import { readFileSync } from 'fs';
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import prisma from '@/lib/prisma';

function webhookSecret(): string {
  try {
    const fromFile = readFileSync('/stripe/whsec', 'utf8').trim();
    return fromFile;
  } catch {
    return '';
  }
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
  apiVersion: '2026-09-30.endive',
});

const SUBSCRIPTION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * @brief Receives Stripe Connect events for monetization and subscriptions.
 * @route POST /api/stripe/webhook
 */
export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  const secret = webhookSecret();
  if (!secret) {
    return NextResponse.json({ error: 'Webhook secret not ready' }, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      secret,
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Invalid signature', details: error?.message },
      { status: 400 },
    );
  }

  if (event.type === 'checkout.session.completed') {
    await saveSubscription(event);
    return NextResponse.json({ received: true });
  }

  if (event.type === 'invoice.paid') {
    await extendSubscription(event);
    return NextResponse.json({ received: true });
  }

  if (event.type === 'customer.subscription.updated') {
    await syncCancellation(event);
    return NextResponse.json({ received: true });
  }

  if (event.type === 'customer.subscription.deleted') {
    await deleteSubscription(event);
    return NextResponse.json({ received: true });
  }

  if (event.type !== 'account.updated') {
    return NextResponse.json({ received: true });
  }

  const account = event.data.object as Stripe.Account;
  const user = await prisma.user.findUnique({
    where: { stripeAccountId: account.id },
    select: { id: true, monetizationStatus: true, stripeChargesEnabled: true },
  });
  if (!user) {
    return NextResponse.json({ received: true });
  }

  const chargesEnabled = Boolean(account.charges_enabled);
  const data: {
    stripeChargesEnabled: boolean;
    stripeDetailsSubmitted: boolean;
    monetizationStatus?: 'OFF' | 'ACTIVE';
  } = {
    stripeChargesEnabled: chargesEnabled,
    stripeDetailsSubmitted: Boolean(account.details_submitted),
  };

  if (!chargesEnabled) {
    data.monetizationStatus = 'OFF';
  } else if (user.monetizationStatus === 'OFF' && !user.stripeChargesEnabled) {
    data.monetizationStatus = 'ACTIVE';
  }

  await prisma.user.update({ where: { id: user.id }, data });
  return NextResponse.json({ received: true });
}

async function saveSubscription(event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session;
  if (session.mode !== 'subscription' || session.payment_status !== 'paid') return;

  const subscriberId = Number(session.metadata?.subscriberId);
  const subscribeeId = Number(session.metadata?.subscribeeId);
  const stripeSubscriptionId =
    typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
  if (!Number.isInteger(subscriberId) || !Number.isInteger(subscribeeId) || !stripeSubscriptionId) return;
  if (subscriberId === subscribeeId) return;

  const artist = await prisma.user.findUnique({
    where: { id: subscribeeId },
    select: { stripeAccountId: true },
  });
  if (!artist?.stripeAccountId || artist.stripeAccountId !== event.account) return;

  const subscriber = await prisma.user.findUnique({
    where: { id: subscriberId },
    select: { id: true },
  });
  if (!subscriber) return;

  const currentPeriodEnd = new Date(Date.now() + SUBSCRIPTION_MS);
  await prisma.subscription.upsert({
    where: { subscriberId_subscribeeId: { subscriberId, subscribeeId } },
    create: { subscriberId, subscribeeId, stripeSubscriptionId, currentPeriodEnd },
    update: { stripeSubscriptionId, currentPeriodEnd },
  });
}

async function extendSubscription(event: Stripe.Event) {
  const invoice = event.data.object as Stripe.Invoice;
  if (invoice.billing_reason !== 'subscription_cycle') return;

  const details = invoice.parent?.subscription_details;
  const subscription = details?.subscription;
  const stripeSubscriptionId = typeof subscription === 'string' ? subscription : subscription?.id;
  if (!stripeSubscriptionId) return;

  const row = await prisma.subscription.findUnique({
    where: { stripeSubscriptionId },
    select: { id: true, currentPeriodEnd: true },
  });
  if (!row) return;

  const base = row.currentPeriodEnd.getTime() > Date.now() ? row.currentPeriodEnd : new Date();
  await prisma.subscription.update({
    where: { id: row.id },
    data: { currentPeriodEnd: new Date(base.getTime() + SUBSCRIPTION_MS) },
  });
}

async function syncCancellation(event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  await prisma.subscription.updateMany({
    where: { stripeSubscriptionId: subscription.id },
    data: { cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end) },
  });
}

async function deleteSubscription(event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  await prisma.subscription.deleteMany({
    where: { stripeSubscriptionId: subscription.id },
  });
}