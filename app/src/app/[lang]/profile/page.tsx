import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth'
import prisma from '@/lib/prisma'
import Avatar from '@/components/Avatar'
import ButtonLink from '@/components/ButtonLink'
import Card from '@/components/Card'
import InfoRow from '@/components/InfoRow'
import SectionCard from '@/components/SectionCard'
import { getDictionary, hasLocale } from '@/lib/dictionaries'
import BioField from './BioField'
import AvatarField from './AvatarField'

type Props = { params: Promise<{ lang: string }> }

function formatDate(date: Date, lang: string) {
  return new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(date)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  if (!hasLocale(lang)) return {}
  const dict = await getDictionary(lang)
  return { title: dict.profile.title }
}

export default async function Profile({ params }: Props) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)

  const cookieStore = await cookies()
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value
  const session = token ? await verifyToken(token) : null
  if (!session) redirect(`/${lang}?logout=1`)

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      username: true,
      avatarUrl: true,
      bio: true,
      isOnline: true,
      lastSeenAt: true,
      monetizationStatus: true,
    },
  })
  if (!user) redirect(`/${lang}?logout=1`)

  const latestArtworks = await prisma.artwork.findMany({
    where: { authorId: session.userId },
    orderBy: { createdAt: 'desc' },
    take: 6,
    select: { id: true, title: true, imageUrl: true },
  })

  const friendships = await prisma.friendship.findMany({
    where: {
      status: 'ACCEPTED',
      OR: [{ requesterId: session.userId }, { addresseeId: session.userId }],
    },
    include: {
      requester: { select: { id: true, username: true, avatarUrl: true } },
      addressee: { select: { id: true, username: true, avatarUrl: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 3,
  })
  const friends = friendships.map((friendship) =>
    friendship.requesterId === session.userId ? friendship.addressee : friendship.requester
  )

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre en dehors de la carte */}
      <h1 className="text-3xl font-bold text-purple md:text-5xl">{dict.profile.title}</h1>

      <Card color="purple" background="lavender">
        <div className="flex flex-col gap-6 p-4 md:p-6">
          {/* avatar + informations : l'un sous l'autre sur téléphone, côte à côte à partir de sm */}
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <AvatarField initialUrl={user.avatarUrl} />
            <dl className="flex w-full min-w-0 flex-1 flex-col gap-2">
              <InfoRow label={dict.profile.name}>{user.username}</InfoRow>
              <InfoRow label={dict.profile.bio}>
                <BioField initialBio={user.bio} />
              </InfoRow>
              <InfoRow label={dict.profile.status}>
                {user.isOnline ? dict.profile.online : dict.profile.offline}
              </InfoRow>
              <InfoRow label={dict.profile.last_seen}>
                <time dateTime={user.lastSeenAt.toISOString()}>
                  {formatDate(user.lastSeenAt, lang)}
                </time>
              </InfoRow>
            </dl>
          </div>

          {/* deux sous-cartes : l'une sous l'autre sur téléphone, côte à côte à partir de md */}
          <div className="grid gap-6 md:grid-cols-2">
            <SectionCard id="friends-title" title={dict.profile.friends}>
              {friends.length === 0 ? (
                <p>{dict.profile.no_friends}</p>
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
                <ButtonLink href={`/${lang}/friends`} variant="lavender" className="px-4 py-2">
                  {dict.profile.see_all_friends}
                </ButtonLink>
              </div>
            </SectionCard>

            <SectionCard
              id="gallery-title"
              title={
                user.monetizationStatus === 'ACTIVE'
                  ? dict.profile.gallery_premium
                  : dict.profile.gallery_free
              }
            >
              {latestArtworks.length === 0 ? (
                <p>{dict.profile.no_artwork}</p>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {latestArtworks.map((art) => (
                    <li key={art.id}>
                      <Link
                        href={`/${lang}/artwork/${art.id}`}
                        className="block rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender"
                      >
                        {/* alt vide : le titre est écrit juste en dessous (évite une double lecture) */}
                        <Image
                          src={art.imageUrl}
                          alt=""
                          width={160}
                          height={72}
                          unoptimized
                          className="h-18 w-full rounded bg-lavender object-cover"
                        />
                        <p className="mt-1 break-words text-sm">{art.title}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-auto">
                <ButtonLink href={`/${lang}/gallery`} variant="lavender" className="px-4 py-2">
                  {dict.profile.see_all_artworks}
                </ButtonLink>
              </div>
            </SectionCard>
          </div>
        </div>
      </Card>
    </div>
  )
}
