import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth'
import prisma from '@/lib/prisma'
import Card from '@/components/Card'
import { getDictionary, hasLocale } from '@/lib/dictionaries'
import UploadForm from './UploadForm'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  if (!hasLocale(lang)) return {}
  const dict = await getDictionary(lang)
  return { title: dict.contribution.title }
}

export default async function Contribution({ params }: Props) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)

  const cookieStore = await cookies()
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value
  const session = token ? await verifyToken(token) : null
  if (!session) redirect(`/${lang}?logout=1`)

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { monetizationStatus: true },
  })
  if (!user) redirect(`/${lang}?logout=1`)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre en dehors de la carte, de la couleur de la carte */}
      <h1 className="text-3xl font-bold text-red md:text-5xl">{dict.contribution.title}</h1>

      <Card color="red" background="yellow">
        <div className="flex flex-col gap-4 p-4 md:p-6">
          <UploadForm canBePremium={user.monetizationStatus === 'ACTIVE'} />
        </div>
      </Card>
    </div>
  )
}