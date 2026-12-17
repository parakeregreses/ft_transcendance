import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { closeUserOnStripe } from '@/lib/stripe';

const ROLES = ['USER', 'MODERATOR', 'ADMIN'] as const;
type RoleName = (typeof ROLES)[number];

async function requireAdmin(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return { error: NextResponse.json({ error: 'Authentication required' }, { status: 401 }) };
  }
  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true },
  });
  if (admin?.role !== 'ADMIN') {
    return { error: NextResponse.json({ error: 'Admin access required' }, { status: 403 }) };
  }
  return { admin };
}

function isRole(value: unknown): value is RoleName {
  return typeof value === 'string' && ROLES.includes(value as RoleName);
}

/**
 * @brief changes a user's role. An admin cannot change their own role or demote the last admin.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(request);
    if ('error' in auth) return auth.error;

    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
    }
    if (id === auth.admin.id) {
      return NextResponse.json({ error: 'You cannot change your own role' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    if (!isRole(body?.role)) {
      return NextResponse.json({ error: 'Role must be USER, MODERATOR, or ADMIN' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (target.role === 'ADMIN' && body.role !== 'ADMIN') {
      const admins = await prisma.user.count({ where: { role: 'ADMIN' } });
      if (admins <= 1) {
        return NextResponse.json({ error: 'Cannot change the role of the last admin' }, { status: 400 });
      }
    }

    const user = await prisma.user.update({
      where: { id },
      data: { role: body.role },
      select: { id: true, username: true, role: true },
    });
    return NextResponse.json({ user });
  } catch (error) {
    console.error('[API /api/admin/users/[id] PATCH] Error:', error);
    return NextResponse.json({ error: 'Failed to update role' }, { status: 500 });
  }
}

/**
 * @brief deletes a user. An admin cannot delete their own account or the last admin.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(request);
    if ('error' in auth) return auth.error;

    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
    }
    if (id === auth.admin.id) {
      return NextResponse.json({ error: 'You cannot delete your own account' }, { status: 403 });
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        stripeAccountId: true,
        subscriptions: {
          select: {
            stripeSubscriptionId: true,
            subscribee: { select: { stripeAccountId: true } },
          },
        },
      },
    });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (target.role === 'ADMIN') {
      const admins = await prisma.user.count({ where: { role: 'ADMIN' } });
      if (admins <= 1) {
        return NextResponse.json({ error: 'Cannot delete the last admin' }, { status: 400 });
      }
    }

    try {
      await closeUserOnStripe({
        stripeAccountId: target.stripeAccountId,
        paidSubscriptions: target.subscriptions.flatMap((subscription) =>
          subscription.stripeSubscriptionId && subscription.subscribee.stripeAccountId
            ? [{
                subscriptionId: subscription.stripeSubscriptionId,
                stripeAccountId: subscription.subscribee.stripeAccountId,
              }]
            : []
        ),
      });
    } catch (error: any) {
      console.error('[API /api/admin/users/[id] DELETE] Stripe error:', error);
      return NextResponse.json(
        { error: 'Failed to close the Stripe account', details: error?.message },
        { status: 502 }
      );
    }

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ message: 'User deleted', id });
  } catch (error) {
    console.error('[API /api/admin/users/[id] DELETE] Error:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
