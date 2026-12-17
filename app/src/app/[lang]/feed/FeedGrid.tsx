'use client';

import { useState } from 'react';
import Avatar from '@/components/Avatar'
import Link from 'next/link';
import Card from '@/components/Card'
import LoadMoreButton from '@/components/LoadMoreButton'
import { useDictionary } from '@/components/DictionaryProvider'
import Image from "next/image";

export interface FeedArtwork {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string;
  isPremium: boolean;
  isLocked: boolean;
  createdAt: string;
  author: {
    id: number;
    username: string;
    avatarUrl: string | null;
  };
  likesCount: number;
  commentsCount: number;
}

interface FeedGridProps {
  initialArtworks: FeedArtwork[];
  initialHasMore: boolean;
  isFriendsOnly: boolean;
}

/**
 * @brief formats iso date string to readable string
 * @param isoDate iso date string
 * @return formatted date string
 */
function formatDate(isoDate: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(isoDate));
}

/**
 * @brief client component rendering the artwork grid and load more button
 * @param props initial artworks, pagination flag, and active filter
 * @return rendered artwork grid with append pagination
 */
export default function FeedGrid({
  initialArtworks,
  initialHasMore,
  isFriendsOnly,
}: FeedGridProps) {
  const [artworks, setArtworks] = useState<FeedArtwork[]>(initialArtworks);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  /**
   * @brief fetches the next nine artworks older than the last item in the list
   */
  const handleLoadMore = async () => {
    if (isLoading || !hasMore || artworks.length === 0) return;

    const lastArtwork = artworks[artworks.length - 1];
    setIsLoading(true);

    try {
      const params = new URLSearchParams({
        limit: '9',
        cursor: String(lastArtwork.id),
      });
      if (isFriendsOnly) {
        params.set('filter', 'friends');
      }

      const response = await fetch(`/api/artworks?${params.toString()}`);
      if (!response.ok) return;

      const data = await response.json();
      if (Array.isArray(data.artworks)) {
        setArtworks((prev) => [...prev, ...data.artworks]);
        setHasMore(Boolean(data.hasMore));
      }
    } catch (error) {
      console.error('failed to load more artworks:', error);
    } finally {
      setIsLoading(false);
    }
  };
	const { lang, dict } = useDictionary()

if (artworks.length === 0) {
	return (
		<section className="px-4 py-12 text-center text-purple">
			<p>
				{isFriendsOnly
					? dict.feed.no_art_friend
					: dict.feed.no_art_all}
			</p>
		</section>
	);
}

return (
	<>
	<ul className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6">
	{artworks.map((art) => (
		<li key={art.id}>
			<Card color="purple" background="purple">
				<header className="flex items-center text-lavender gap-2 p-3">
					<Link href={`/${lang}/user/${art.author.username}`} className="flex items-center gap-2 hover:underline">
						<Avatar src={art.author.avatarUrl} alt=""/>
						<span className="text-sm font-semibold">{art.author.username}</span>
					</Link>
					<time dateTime={art.createdAt} className="ms-auto text-xs text-lavender">
							{formatDate(art.createdAt, lang)}
					</time>
					</header>
					<Link
						href={`/${lang}/artwork/${art.id}`}
						// lien décoratif : le titre en dessous mène à la même page,
						// donc on le retire du clavier et des lecteurs d'écran (un seul arrêt Tab par œuvre)
						tabIndex={-1}
						aria-hidden="true"
						className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-lavender"
					>
						{art.isLocked ? (
							<Image
								src="/img/lock.svg"
								alt=""
								fill
								sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
								className="bg-lavender object-contain p-10"
							/>
						) : (
							<Image
								src={art.imageUrl}
								alt=""
								fill
								unoptimized
								sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
								className="object-contain"
							/>
						)}
					</Link>
					<div className="flex flex-1 flex-col gap-1.5 p-3">
						<h2 className="text-base font-semibold text-lavender">
							<Link href={`/${lang}/artwork/${art.id}`}>{art.title}</Link>
						</h2>
						{art.description && (
							<p className="text-sm text-lavender">{art.description}</p>
						)}

						<footer className="mt-auto flex items-center gap-3 border-t border-lavender pt-2 text-xs text-lavender">
							<span>♥ {art.likesCount}</span>
							<span>💬 {art.commentsCount}</span>
							{art.isPremium && (
								<span className="ms-auto rounded bg-amber-100 px-1.5 py-0.5 text-[0.7rem] font-bold uppercase text-amber-600">
									{dict.artwork.premium}
								</span>
							)}
						</footer>
					</div>
				</Card>
				</li>
			))}
		</ul>

		{hasMore && (
			<LoadMoreButton
				className="mt-8"
				onClick={handleLoadMore}
				isLoading={isLoading}
				label={dict.feed.more}
			/>
		)}
	</>
);
}

