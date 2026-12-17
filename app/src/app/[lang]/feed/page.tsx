import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import FeedGrid, { FeedArtwork } from './FeedGrid';
import { getSession } from '@/lib/session';
import FilterLink from '@/components/FilterLink';
import Card from '@/components/Card'
import { getDictionary, hasLocale } from '@/lib/dictionaries'

export const metadata: Metadata = {
	title: 'Community Feed',
	description: 'Browse the latest MS-Paint artworks shared by the Painthub community.',
};


interface FeedPageProps {
	params: Promise<{ lang: string }>;
	searchParams?: Promise<{ filter?: string }>;
}

/**
 * @brief authenticated community feed displaying recent artworks
 * @param props page properties with optional filter query param
 * @return rendered feed component
 */
export default async function FeedPage({ params, searchParams }: FeedPageProps) {
	const { lang } = await params
	if (!hasLocale(lang)) notFound()
	const dict = await getDictionary(lang)

	const user = await getSession()
	if (!user) redirect(`/${lang}?logout=1`)
	
	const resolvedParams = searchParams ? await searchParams : {};
	const isFriendsOnly = resolvedParams.filter === 'friends';

	// resolve friend ids if filtering by friends
	let authorCondition = undefined;
	if (isFriendsOnly) {
    	const friendships = await prisma.friendship.findMany({
    	  where: {
    	    status: 'ACCEPTED',
    	    OR: [
    	      { requesterId: user.id },
    	      { addresseeId: user.id },
    	    ],
    	  },
    	  select: {
    	    requesterId: true,
    	    addresseeId: true,
    	  },
    });

    const friendIds = friendships.map((f) =>
      f.requesterId === user.id ? f.addresseeId : f.requesterId
    );

    authorCondition = { in: friendIds };
  }

  // check viewer active subscriptions for premium access
  const subscriptions = await prisma.subscription.findMany({
    where: {
      subscriberId: user.id,
      currentPeriodEnd: { gt: new Date() },
    },
    select: {
      subscribeeId: true,
    },
  });
  const subscribedIds = new Set(subscriptions.map((s) => s.subscribeeId));

  // fetch latest nine artworks plus one extra to check if more exist
  const limit = 9;
  const artworksRaw = await prisma.artwork.findMany({
    where: authorCondition ? { authorId: authorCondition } : undefined,
    take: limit + 1,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      title: true,
      description: true,
      imageUrl: true,
      isPremium: true,
      createdAt: true,
      author: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          monetizationStatus: true,
        },
      },
      _count: {
        select: {
          likes: true,
          comments: true,
        },
      },
    },
  });

  const initialHasMore = artworksRaw.length > limit;
  const slicedArtworks = initialHasMore ? artworksRaw.slice(0, limit) : artworksRaw;

  const initialArtworks: FeedArtwork[] = slicedArtworks.map((art) => {
	const isLocked =
		art.isPremium &&
		art.author.monetizationStatus === 'ACTIVE' &&
		art.author.id !== user.id &&
		!subscribedIds.has(art.author.id);

    return {
      id: art.id,
      title: art.title,
      description: isLocked ? null : art.description,
      imageUrl: isLocked ? '/img/lock.svg' : art.imageUrl,
      isPremium: art.isPremium,
      isLocked,
      createdAt: art.createdAt.toISOString(),
      author: art.author,
      likesCount: art._count.likes,
      commentsCount: art._count.comments,
    };
  });

  return (
	<div className="flex flex-col gap-6 px-4 py-8 md:px-20 md:py-10">
		{/* titre et introduction en dehors de la carte */}
		<div className="flex flex-col gap-1 text-purple">
			<h1 className="text-3xl font-bold md:text-5xl">{dict.feed.title}</h1>
			<p>{dict.feed.intro}</p>
		</div>

		<Card color="purple" background="lavender">
			<div className="p-4 md:p-6">
			{/* filtres « tout / amis » en haut de la carte */}
			<nav aria-label={dict.feed.filter} className="mb-6 flex flex-wrap gap-2">
				<FilterLink href={`/${lang}/feed`} label={dict.feed.all} active={!isFriendsOnly} />
				<FilterLink href={`/${lang}/feed?filter=friends`} label={dict.feed.friends} active={isFriendsOnly} />
			</nav>
			<FeedGrid
				key={isFriendsOnly ? 'friends' : 'all'}
				initialArtworks={initialArtworks}
				initialHasMore={initialHasMore}
				isFriendsOnly={isFriendsOnly}
			/>
			</div>
		</Card>
	</div>
  );
}
