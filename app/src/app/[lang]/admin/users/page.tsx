import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import prisma from '@/lib/prisma'
import { getDictionary, hasLocale } from '@/lib/dictionaries'
import Card from '@/components/Card'
import UserList from './UserList'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  if (!hasLocale(lang)) return {}
  const dict = await getDictionary(lang)
  return { title: dict.admin.users }
}

export default async function UsersPage({ params }: Props) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)

  const user = await getSession()
  if (!user) redirect(`/${lang}?logout=1`)
  if (user.role !== 'ADMIN') redirect(`/${lang}/profile`)

  const users = await prisma.user.findMany({
    orderBy: { username: 'asc' },
    select: { id: true, username: true, email: true, role: true },
  })

  return (
    <>
      {/* titre en dehors de la carte */}
      <h1 className="text-3xl font-bold text-purple md:text-5xl">{dict.admin.users}</h1>
      <Card color="purple" background="lavender">
        <div className="p-4 md:p-6">
          <UserList users={users} selfId={user.id} />
        </div>
      </Card>
    </>
  )
}