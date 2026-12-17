'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import LoadMoreButton from '@/components/LoadMoreButton';
import { PAGE_SIZE } from '@/lib/pageSize';
import type { PagedFriend } from '@/lib/pagedLists';
import { useDictionary } from '@/components/DictionaryProvider';

type PagedFriendsProps = {
  username: string;
  initialFriends: PagedFriend[];
  initialHasMore: boolean;
  listClassName: string;
  itemClassName: string;
  imageClassName?: string;
  asList?: boolean;
};

type FriendsResponse = {
  friends?: PagedFriend[];
  hasMore?: boolean;
};

export default function PagedFriends({
  username,
  initialFriends,
  initialHasMore,
  listClassName,
  itemClassName,
  imageClassName,
  asList = false,
}: PagedFriendsProps) {
  const { lang, dict } = useDictionary();
  const [friends, setFriends] = useState(initialFriends);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [isLoading, setIsLoading] = useState(false);

  async function handleLoadMore() {
    if (isLoading || !hasMore || friends.length === 0) return;
    const last = friends[friends.length - 1];
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        cursor: String(last.friendshipId),
      });
      const res = await fetch(`/api/users/${encodeURIComponent(username)}/friends?${params}`);
      if (!res.ok) return;
      const data = await res.json() as FriendsResponse;
      if (Array.isArray(data.friends)) {
        setFriends((prev) => [...prev, ...data.friends!]);
        setHasMore(Boolean(data.hasMore));
      }
    } finally {
      setIsLoading(false);
    }
  }

  const links = friends.map((friend) => (
    <Link key={friend.id} href={`/${lang}/user/${friend.username}`} className={itemClassName}>
      <Image
        className={imageClassName}
        src={friend.avatarUrl || '/default-avatar.png'}
        alt=""
        width={asList ? 48 : 40}
        height={asList ? 48 : 40}
        unoptimized
      />
      <span>{friend.username}</span>
    </Link>
  ));

  return (
    <>
      {asList ? (
        <ul className={listClassName}>
          {links.map((link, index) => (
            <li key={friends[index].id}>{link}</li>
          ))}
        </ul>
      ) : (
        <div className={listClassName}>{links}</div>
      )}
      {hasMore && (
        <LoadMoreButton onClick={handleLoadMore} isLoading={isLoading} label={dict.friends.load_more} />
      )}
    </>
  );
}
