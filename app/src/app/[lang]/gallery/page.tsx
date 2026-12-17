import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { pageArtworks, viewerArtworkAccess } from '@/lib/pagedLists'
import PagedArtworks from '@/components/PagedArtworks'
import Card from '@/components/Card'
import ButtonLink from '@/components/ButtonLink'
import SectionCard from '@/components/SectionCard'
import MonetizationButton from './MonetizationButton'
import { isOnboardingSubmitted } from '@/lib/stripe'
import { getDictionary, hasLocale } from '@/lib/dictionaries'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  if (!hasLocale(lang)) return {}
  const dict = await getDictionary(lang)
  return { title: dict.gallery.title }
}

export default async function Gallery({ params }: Props) {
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
      monetizationStatus: true,
      stripeAccountId: true,
      stripeChargesEnabled: true,
    },
  })
  if (!user) redirect(`/${lang}?logout=1`)

  let waitingForStripe = false
  if (user.stripeAccountId && user.monetizationStatus !== 'ACTIVE' && !user.stripeChargesEnabled) {
    try {
      waitingForStripe = await isOnboardingSubmitted(user.stripeAccountId)
    } catch {
      waitingForStripe = false
    }
  }

  const access = await viewerArtworkAccess(session.userId, session.userId, user.monetizationStatus)
  const { artworks, hasMore } = await pageArtworks(access, null)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre en dehors de la carte */}
      <h1 className="text-3xl font-bold text-purple md:text-5xl">{dict.gallery.title}</h1>

      <Card color="purple" background="lavender">
        <div className="flex flex-col gap-6 p-4 md:p-6">
          <div className="flex flex-col items-start gap-2">
            <MonetizationButton
              status={user.monetizationStatus}
              stripeAccountId={user.stripeAccountId}
              chargesEnabled={user.stripeChargesEnabled}
              waiting={waitingForStripe}
              returnTo="gallery"
            />
            {user.monetizationStatus !== 'ACTIVE' && (
              <p className="text-sm">{dict.gallery.premium_hint}</p>
            )}
          </div>

          {/* sous-carte violette, avec le bouton « ajouter » à droite du titre */}
          <SectionCard
            id="my-artwork-title"
            title={dict.gallery.my_artwork}
            action={
              <ButtonLink href={`/${lang}/contribution`} variant="lavender" className="px-4 py-2">
                {dict.gallery.add_artwork}
              </ButtonLink>
            }
          >
            {artworks.length === 0 ? (
              <p>{dict.gallery.no_artwork}</p>
            ) : (
              <PagedArtworks
                author={user.username}
                initialArtworks={artworks}
                initialHasMore={hasMore}
                showSwitch
                switchDisabled={user.monetizationStatus !== 'ACTIVE'}
              />
            )}
          </SectionCard>
        </div>
      </Card>
    </div>
  )
}