import prisma from '@/lib/prisma';
import { PAGE_SIZE } from '@/lib/pageSize';

export type PagedFriend = {
  friendshipId: number;
  id: number;
  username: string;
  avatarUrl: string | null;
  isOnline: boolean;
};

export type PagedArtwork = {
  id: number;
  title: string;
  imageUrl: string;
  isPremium: boolean;
  isLocked: boolean;
};

type ArtworkAccess = {
  viewerId: number | null;
  authorId: number;
  monetizationActive: boolean;
  hasSubscription: boolean;
};

export async function pageFriends(userId: number, cursor: number | null) {
  const rows = await prisma.friendship.findMany({
    where: {
      status: 'ACCEPTED',
      OR: [
        { requesterId: userId },
        { addresseeId: userId },
      ],
    },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      requester: { select: { id: true, username: true, avatarUrl: true, isOnline: true } },
      addressee: { select: { id: true, username: true, avatarUrl: true, isOnline: true } },
    },
  });

  const hasMore = rows.length > PAGE_SIZE;
  const slice = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const friends: PagedFriend[] = slice.map((row) => {
    const friend = row.requesterId === userId ? row.addressee : row.requester;
    return {
      friendshipId: row.id,
      id: friend.id,
      username: friend.username,
      avatarUrl: friend.avatarUrl,
      isOnline: friend.isOnline,
    };
  });

  return { friends, hasMore };
}

export async function viewerArtworkAccess(viewerId: number | null, authorId: number, monetizationStatus: string): Promise<ArtworkAccess> {
  const monetizationActive = monetizationStatus === 'ACTIVE';
  const isAuthor = viewerId === authorId;
  let hasSubscription = false;
  if (viewerId && !isAuthor && monetizationActive) {
    const subscription = await prisma.subscription.findUnique({
      where: {
        subscriberId_subscribeeId: {
          subscriberId: viewerId,
          subscribeeId: authorId,
        },
      },
      select: { currentPeriodEnd: true },
    });
    hasSubscription = Boolean(subscription && subscription.currentPeriodEnd.getTime() > Date.now());
  }
  return { viewerId, authorId, monetizationActive, hasSubscription };
}

export async function pageArtworks(access: ArtworkAccess, cursor: number | null) {
  const rows = await prisma.artwork.findMany({
    where: { authorId: access.authorId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, title: true, imageUrl: true, isPremium: true },
  });

  const hasMore = rows.length > PAGE_SIZE;
  const slice = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const isAuthor = access.viewerId === access.authorId;
  const artworks: PagedArtwork[] = slice.map((art) => {
    const isLocked = access.monetizationActive && art.isPremium && !isAuthor && !access.hasSubscription;
    return {
      id: art.id,
      title: art.title,
      imageUrl: isLocked ? '/img/lock.svg' : art.imageUrl,
      isPremium: art.isPremium,
      isLocked,
    };
  });

  return { artworks, hasMore };
}
