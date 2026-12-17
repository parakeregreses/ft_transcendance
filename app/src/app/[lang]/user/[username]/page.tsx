import type { Metadata } from 'next'
import { getDictionary, hasLocale } from '@/lib/dictionaries'
import Avatar from '@/components/Avatar'
import ButtonLink from '@/components/ButtonLink'
import Card from '@/components/Card'
import SectionCard from '@/components/SectionCard'
import InfoRow from '@/components/InfoRow'
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { verifyToken, AUTH_COOKIE_NAME } from "@/lib/auth";
import prisma from "@/lib/prisma";
import FriendButton from "./FriendButton";
import SubscribeButton from "./SubscribeButton";
import CancelButton from "./CancelButton";

function formatDate(date: Date) {
    return new Intl.DateTimeFormat("en-GB", {
        dateStyle: "long",
        timeStyle: "short",
    }).format(date);
}

function daysRemaining(end: Date) {
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000))
}

type UserProfileProps = {
  params: Promise<{ lang: string; username: string }>
}

/**
 * @brief generates dynamic seo metadata for an artist profile page
 * @param props route params containing username
 * @return dynamic metadata object
 */
export async function generateMetadata({ params }: UserProfileProps): Promise<Metadata> {
    const { username } = await params;
    const user = await prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        select: {
            username: true,
            bio: true,
            avatarUrl: true,
        },
    });

    if (!user) {
        return { title: "Artist Not Found" };
    }

    const description = user.bio?.trim()
        ? user.bio
        : `View ${user.username}'s MS-Paint artwork gallery and profile on Painthub.`;

    return {
        title: `${user.username}'s Profile`,
        description,
        openGraph: {
            title: `${user.username} | Painthub`,
            description,
            images: [user.avatarUrl || "/default-avatar.png"],
            type: "profile",
        },
    };
}

export default async function UserProfile({ params }: UserProfileProps) {
  const { lang, username } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    const session = token ? await verifyToken(token) : null;
    if (!session) redirect(`/${lang}?logout=1`);

  const user = await prisma.user.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
    select: {
      id: true,
      username: true,
      avatarUrl: true,
      bio: true,
      isOnline: true,
      lastSeenAt: true,
      monetizationStatus: true,
    },
  })
  if (!user) notFound()

  const artworks = await prisma.artwork.findMany({
    where: { authorId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 6,
    select: { id: true, title: true, imageUrl: true, isPremium: true },
  })

  const isAuthor = session?.userId === user.id

  const friendships = await prisma.friendship.findMany({
    where: {
      status: 'ACCEPTED',
      OR: [{ requesterId: user.id }, { addresseeId: user.id }],
    },
    include: {
      requester: { select: { id: true, username: true, avatarUrl: true } },
      addressee: { select: { id: true, username: true, avatarUrl: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 3,
  })
  const friends = friendships.map((friendship) =>
    friendship.requesterId === user.id ? friendship.addressee : friendship.requester
  )

  const relation =
    session && !isAuthor
      ? await prisma.friendship.findFirst({
          where: {
            OR: [
              { requesterId: session.userId, addresseeId: user.id },
              { requesterId: user.id, addresseeId: session.userId },
            ],
          },
          select: { id: true, status: true, requesterId: true },
        })
      : null
  const friendStatus =
    !session || isAuthor || relation?.status === 'BLOCKED'
      ? null
      : !relation
        ? 'NONE'
        : relation.status === 'ACCEPTED'
          ? 'FRIENDS'
          : relation.status === 'PENDING' && relation.requesterId === session.userId
            ? 'PENDING'
            : relation.status === 'PENDING'
              ? 'INCOMING'
              : 'NONE'

  const subscription =
    session && !isAuthor
      ? await prisma.subscription.findUnique({
          where: {
            subscriberId_subscribeeId: {
              subscriberId: session.userId,
              subscribeeId: user.id,
            },
          },
          select: { currentPeriodEnd: true, cancelAtPeriodEnd: true },
        })
      : null
  const activeSubscription =
    subscription && subscription.currentPeriodEnd.getTime() > Date.now() ? subscription : null

  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat(lang, {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(date)

  const galleryTitle = `${dict.user.gallery} (${
    user.monetizationStatus === 'ACTIVE' ? dict.user.premium : dict.user.free
  })`

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre en dehors de la carte */}
      <h1 className="break-words text-3xl font-bold leading-tight text-purple md:text-5xl">
        {dict.user.profileOf.replace('{username}', user.username)}
      </h1>

      <Card color="purple" background="lavender">
        <div className="flex flex-col gap-6 p-4 md:p-6">
          {/* avatar + informations + bouton d'ami : l'un sous l'autre sur téléphone, côte à côte à partir de sm */}
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <Avatar src={user.avatarUrl} size={120} alt="" />
            <dl className="flex w-full min-w-0 flex-1 flex-col gap-2">
              <InfoRow label={dict.user.bio}>
                <span className="whitespace-pre-line">
                  {user.bio?.trim() ? user.bio : dict.user.noBio}
                </span>
              </InfoRow>
              <InfoRow label={dict.user.status}>
                {user.isOnline ? dict.user.online : dict.user.offline}
              </InfoRow>
              <InfoRow label={dict.user.lastSeen}>
                <time dateTime={user.lastSeenAt.toISOString()}>{formatDate(user.lastSeenAt)}</time>
              </InfoRow>
            </dl>
            {friendStatus && (
              <div className="w-full sm:w-auto">
                <FriendButton
                  key={user.id}
                  username={user.username}
                  friendshipId={relation?.id ?? null}
                  status={friendStatus}
                />
              </div>
            )}
          </div>

          {/* sous-cartes : l'une sous l'autre sur téléphone ; à partir de md, amis (1/3) et galerie (2/3) */}
          <div className="grid gap-6 md:grid-cols-[1fr_2fr]">
            <SectionCard id="friends-title" title={dict.user.friends}>
              {friends.length === 0 ? (
                <p>{dict.user.noFriends}</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {friends.map((friend) => (
                    <li key={friend.id}>
                      <Link
                        href={`/${lang}/user/${friend.username}`}
                        className="flex items-center gap-3 rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender"
                      >
                        <Avatar src={friend.avatarUrl} size={48} alt="" />
                        <span className="min-w-0 break-words">{friend.username}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {/* mt-auto : le bouton reste en bas de la carte, aligné avec celui de la galerie */}
              <div className="mt-auto">
                <ButtonLink
                  href={isAuthor ? `/${lang}/friends` : `/${lang}/user/${user.username}/friends`}
                  variant="lavender"
                  className="px-4 py-2"
                >
                  {dict.user.seeAllFriends}
                </ButtonLink>
              </div>
            </SectionCard>

            <SectionCard
              id="gallery-title"
              title={galleryTitle}
              action={
                user.monetizationStatus === 'ACTIVE' && !isAuthor ? (
                  <div className="flex flex-col items-start gap-1">
                    {activeSubscription ? (
                      <CancelButton
                        username={user.username}
                        daysLeft={daysRemaining(activeSubscription.currentPeriodEnd)}
                        renewalStopped={activeSubscription.cancelAtPeriodEnd}
                      />
                    ) : (
                      <SubscribeButton username={user.username} />
                    )}
                  </div>
                ) : undefined
              }
            >
              {artworks.length === 0 ? (
                <p>{dict.user.noArtwork}</p>
              ) : (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
                  {artworks.map((art) => {
                    const locked =
                      user.monetizationStatus === 'ACTIVE' &&
                      art.isPremium &&
                      !isAuthor &&
                      !activeSubscription
                    return (
                      <li key={art.id}>
                        <Card color="purple" background="pink">
                          <Link
                            href={`/${lang}/artwork/${art.id}`}
                            className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-purple"
                          >
                            {locked ? (
                              <Image
                                src="/img/lock.svg"
                                alt={dict.user.premiumAlt}
                                width={120}
                                height={120}
                                className="h-30 w-full object-contain p-6"
                              />
                            ) : (
                              // alt vide : le titre est écrit juste en dessous (évite une double lecture)
                              <Image
                                src={art.imageUrl}
                                alt=""
                                width={280}
                                height={240}
                                unoptimized
                                className="h-30 w-full object-cover"
                              />
                            )}
                            <p className="break-words p-2 font-bold">{art.title}</p>
                          </Link>
                        </Card>
                      </li>
                    )
                  })}
                </ul>
              )}
              <div className="mt-auto">
                <ButtonLink
                  href={`/${lang}/user/${user.username}/artworks`}
                  variant="lavender"
                  className="px-4 py-2"
                >
                  {dict.user.seeAllArtworks}
                </ButtonLink>
              </div>
            </SectionCard>
          </div>
        </div>
      </Card>
    </div>
  )
}
