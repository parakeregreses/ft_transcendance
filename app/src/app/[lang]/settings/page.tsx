import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { isOnboardingSubmitted } from '@/lib/stripe'
import Avatar from '@/components/Avatar'
import Card from '@/components/Card'
import InfoRow from '@/components/InfoRow'
import SectionCard from '@/components/SectionCard'
import { getDictionary, hasLocale } from '@/lib/dictionaries'
import BioField from '../profile/BioField'
import MonetizationButton from '../gallery/MonetizationButton'
import UsernameField from './UsernameField'
import TwoFactorField from './TwoFactorField'
import PasswordField from './PasswordField'
import EmailField from './EmailField'
import ApiKeysField from './ApiKeysField'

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
  return { title: dict.settings.title }
}

export default async function Settings({ params }: Props) {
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
      email: true,
      avatarUrl: true,
      bio: true,
      lastSeenAt: true,
      createdAt: true,
      twoFactorEnabled: true,
      monetizationStatus: true,
      stripeAccountId: true,
      stripeChargesEnabled: true,
      password: true,
      apiKeys: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          key: true,
          createdAt: true,
          lastUsedAt: true,
        },
      },
    },
  })
  if (!user) redirect(`/${lang}?logout=1`)

  const initialKeys = user.apiKeys.map((k) => ({
    id: k.id,
    name: k.name,
    key: k.key,
    createdAt: k.createdAt.toISOString(),
    lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
  }))

  let waitingForStripe = false
  if (user.stripeAccountId && user.monetizationStatus !== 'ACTIVE' && !user.stripeChargesEnabled) {
    try {
      waitingForStripe = await isOnboardingSubmitted(user.stripeAccountId)
    } catch {
      waitingForStripe = false
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre en dehors de la carte */}
      <h1 className="text-3xl font-bold text-purple md:text-5xl">{dict.settings.title}</h1>

      <Card color="purple" background="lavender">
        {/* sous-cartes lavande : les formulaires sont violets, ils resteraient invisibles sur fond violet */}
        <div className="flex flex-col gap-6 p-4 md:p-6">
          <SectionCard id="account-title" title={dict.settings.section_account} tone="lavender">
            <dl className="flex flex-col gap-4">
              <InfoRow label={dict.settings.name}>
                <UsernameField initialUsername={user.username} />
              </InfoRow>
              <InfoRow label={dict.settings.email}>
                <EmailField email={user.email} />
              </InfoRow>
              <InfoRow label={dict.settings.password}>
                <PasswordField hasPassword={Boolean(user.password)} />
              </InfoRow>
              <InfoRow label={dict.settings.two_factor}>
                <TwoFactorField initialEnabled={user.twoFactorEnabled} />
              </InfoRow>
            </dl>
          </SectionCard>

          <SectionCard id="profile-title" title={dict.settings.section_profile} tone="lavender">
            {/* avatar + informations : l'un sous l'autre sur téléphone, côte à côte à partir de sm */}
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
              <Avatar src={user.avatarUrl} size={120} alt="" />
              <dl className="flex w-full min-w-0 flex-1 flex-col gap-4">
                <InfoRow label={dict.profile.bio}>
                  <BioField initialBio={user.bio} />
                </InfoRow>
                <InfoRow label={dict.profile.last_seen}>
                  <time dateTime={user.lastSeenAt.toISOString()}>
                    {formatDate(user.lastSeenAt, lang)}
                  </time>
                </InfoRow>
                <InfoRow label={dict.settings.signed_up}>
                  <time dateTime={user.createdAt.toISOString()}>
                    {formatDate(user.createdAt, lang)}
                  </time>
                </InfoRow>
              </dl>
            </div>
          </SectionCard>

          <SectionCard id="monetization-title" title={dict.settings.monetization} tone="lavender">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                {user.monetizationStatus === 'ACTIVE'
                  ? dict.settings.monetization_premium
                  : dict.settings.monetization_free}
              </span>
              <MonetizationButton
                status={user.monetizationStatus}
                stripeAccountId={user.stripeAccountId}
                chargesEnabled={user.stripeChargesEnabled}
                waiting={waitingForStripe}
                returnTo="settings"
              />
            </div>
          </SectionCard>

          <SectionCard id="api-keys-title" title={dict.settings.api_keys} tone="lavender">
            <ApiKeysField initialKeys={initialKeys} />
          </SectionCard>
        </div>
      </Card>
    </div>
  )
}