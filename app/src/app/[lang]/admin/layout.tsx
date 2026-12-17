import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'

export default async function AdminLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const user = await getSession()
  if (!user) {
    redirect(`/${lang}?logout=1`)
  }
  if (user.role !== 'ADMIN') {
    redirect(`/${lang}/profile`)
  }
  // la carte est dans chaque page d'administration, pour que le titre puisse être au-dessus
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:py-10">
      {children}
    </div>
  )
}