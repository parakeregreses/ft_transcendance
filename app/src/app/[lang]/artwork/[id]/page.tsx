import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth'
import prisma from '@/lib/prisma'
import Card from '@/components/Card'
import Avatar from '@/components/Avatar'
import { getDictionary, hasLocale } from '@/lib/dictionaries'
import ArtworkInteractions, { type CommentItem } from './ArtworkInteractions'
import ArtworkActions from './ArtworkActions'

type Props = {
  params: Promise<{ lang: string; id: string }>
  searchParams: Promise<{ edited?: string }>
}

// date lisible, dans la langue du visiteur
function formatDate(date: Date, lang: string): string {
  return new Intl.DateTimeFormat(lang, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(date)
}

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const { id: rawId } = await params
  const id = parseInt(rawId, 10)
  if (isNaN(id)) return {}
  const artwork = await prisma.artwork.findUnique({
    where: { id },
    select: { title: true },
  })
  return artwork ? { title: artwork.title } : {}
}

export default async function ArtworkPage({ params, searchParams }: Props) {
  const { lang, id: rawId } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)

  const cookieStore = await cookies()
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value
  const session = token ? await verifyToken(token) : null
  if (!session) redirect(`/${lang}`)

  const { edited } = await searchParams
  const id = parseInt(rawId, 10)
  if (isNaN(id)) notFound()

  const artwork = await prisma.artwork.findUnique({
    where: { id },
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
      _count: { select: { likes: true } },
      likes: {
        where: { userId: session.userId },
        select: { id: true },
      },
      comments: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          content: true,
          createdAt: true,
          user: { select: { id: true, username: true, avatarUrl: true } },
        },
      },
    },
  })
  if (!artwork) notFound()

  const viewer = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true },
  })
  const isAuthor = artwork.author.id === session.userId
  const canManage = isAuthor || viewer?.role === 'MODERATOR' || viewer?.role === 'ADMIN'

  const editNotes: Record<string, string> = {
    title: dict.artwork.edited_title,
    description: dict.artwork.edited_description,
    'title,description': dict.artwork.edited_both,
  }
  const editNote = isAuthor && edited ? (editNotes[edited] ?? null) : null

  let isLocked = false
  if (artwork.isPremium && artwork.author.monetizationStatus === 'ACTIVE' && !isAuthor) {
    const subscription = await prisma.subscription.findUnique({
      where: {
        subscriberId_subscribeeId: {
          subscriberId: session.userId,
          subscribeeId: artwork.author.id,
        },
      },
      select: { currentPeriodEnd: true },
    })
    isLocked = !subscription || subscription.currentPeriodEnd <= new Date()
  }

  const initialComments: CommentItem[] = isLocked
    ? []
    : artwork.comments.map((c) => ({
        id: c.id,
        content: c.content,
        createdAt: c.createdAt.toISOString(),
        user: c.user,
      }))

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre de l'œuvre en dehors de la carte, de la couleur de la carte */}
      <h1 className="break-words text-3xl font-bold text-dark-green md:text-5xl">{artwork.title}</h1>

      <Card color="darkgreen" background="darkgreen">
        <div className="flex flex-col text-green gap-6 p-4 md:p-6">
          <header className="flex flex-col gap-3">
            <p className="flex flex-wrap items-center gap-2">
              <Avatar src={artwork.author.avatarUrl} size={32} alt="" />
              <span>
                {dict.artwork.by}{' '}
                <Link
                  href={`/${lang}/user/${artwork.author.username}`}
                  className="font-bold underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
                >
                  {artwork.author.username}
                </Link>
              </span>
              <span aria-hidden="true">•</span>
              <time dateTime={artwork.createdAt.toISOString()}>
                {formatDate(artwork.createdAt, lang)}
              </time>
              {artwork.isPremium && (
                <span className="rounded border-2 border-yellow px-2 text-sm font-bold text-yellow">
                  {dict.artwork.premium}
                </span>
              )}
            </p>
            {editNote && <p className="font-bold text-yellow">{editNote}</p>}
            {canManage && (
              <ArtworkActions
                artworkId={artwork.id}
                title={artwork.title}
                description={artwork.description}
                redirectTo={isAuthor ? `/${lang}/gallery` : `/${lang}/user/${artwork.author.username}`}
                showReason={!isAuthor}
              />
            )}
          </header>

          <div className="flex items-center justify-center rounded-lg border-2 border-green bg-white p-4">
            {isLocked ? (
              <img src="/img/lock.svg" alt={dict.artwork.locked} className="size-30 object-contain" />
            ) : (
              <img
                src={artwork.imageUrl}
                alt={artwork.title}
                className="h-auto max-h-120 w-auto max-w-full object-contain"
              />
            )}
          </div>

          {!isLocked && artwork.description && (
            <p className="whitespace-pre-line break-words">{artwork.description}</p>
          )}

          {!isLocked && (
            <ArtworkInteractions
              artworkId={artwork.id}
              initialLiked={artwork.likes.length > 0}
              initialLikesCount={artwork._count.likes}
              initialComments={initialComments}
            />
          )}
        </div>
      </Card>
    </article>
  )
}