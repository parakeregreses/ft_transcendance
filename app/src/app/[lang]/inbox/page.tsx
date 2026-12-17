import type { Metadata } from 'next'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { getDictionary, hasLocale } from '@/lib/dictionaries'
import Inbox from './Inbox'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  if (!hasLocale(lang)) return {}
  const dict = await getDictionary(lang)
  return { title: dict.inbox.title }
}

export default async function InboxPage({ params }: Props) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()

  // Suspense est obligatoire car Inbox utilise useSearchParams
  return (
    <Suspense fallback={null}>
      <Inbox />
    </Suspense>
  )
}