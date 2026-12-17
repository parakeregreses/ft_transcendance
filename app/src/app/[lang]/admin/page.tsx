import { notFound, redirect } from 'next/navigation'
import { hasLocale } from '@/lib/dictionaries'

type Props = { params: Promise<{ lang: string }> }

export default async function AdminHomePage({ params }: Props) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  redirect(`/${lang}/admin/users`)
}
