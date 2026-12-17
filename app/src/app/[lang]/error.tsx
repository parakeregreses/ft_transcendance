'use client'

import { useEffect } from 'react'
import Button from '@/components/Button'
import ButtonLink from '@/components/ButtonLink'
import Card from '@/components/Card'
import { useDictionary } from '@/components/DictionaryProvider'

const COPY = {
  en: {
    title: 'Service temporarily unavailable',
    message: 'We could not reach the server right now. Please try again in a moment.',
    retry: 'Try again',
    home: 'Back to home',
  },
  fr: {
    title: 'Service temporairement indisponible',
    message: 'Impossible de joindre le serveur pour le moment. Veuillez réessayer dans un instant.',
    retry: 'Réessayer',
    home: "Retour à l'accueil",
  },
  ur: {
    title: 'سروس عارضی طور پر دستیاب نہیں ہے',
    message: 'اس وقت سرور سے رابطہ نہیں ہو سکا۔ براہ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔',
    retry: 'دوبارہ کوشش کریں',
    home: 'ہوم پر واپس جائیں',
  },
} as const

/**
 * @brief catches runtime and database errors inside localized routes and renders a recovery screen
 * @param props error object and next.js reset callback
 * @return styled fallback card with retry and home actions
 */
export default function RouteError({
  error,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { lang } = useDictionary()
  const copy = COPY[lang as keyof typeof COPY] ?? COPY.en

  useEffect(() => {
    console.error('[RouteError]:', error)
  }, [error])

  return (
    <div className="mx-auto my-10 flex w-full max-w-lg flex-col gap-4 px-4 text-center">
      <Card color="red" background="yellow">
        <div className="flex flex-col items-center gap-4 p-6 text-red">
          <h1 className="text-2xl font-bold md:text-3xl">{copy.title}</h1>
          <p className="text-base">{copy.message}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="red"
              className="px-5 py-2"
              onClick={() => window.location.reload()}
            >
              {copy.retry}
            </Button>
            <ButtonLink variant="outline" className="px-5 py-2" href={`/${lang}`}>
              {copy.home}
            </ButtonLink>
          </div>
        </div>
      </Card>
    </div>
  )
}
