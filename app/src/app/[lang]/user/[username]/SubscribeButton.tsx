'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type SubscribeButtonProps = {
  username: string
}

type SubscribeResponse = {
  url?: string
  status?: string
  error?: string
}

export default function SubscribeButton({ username }: SubscribeButtonProps) {
  const { lang, dict } = useDictionary()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  async function subscribe() {
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/stripe/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      const data = (await res.json().catch(() => ({}))) as SubscribeResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (data.url) {
        // on part vers Stripe : le bouton reste bloqué pendant la redirection
        window.location.href = data.url
        return
      }
      if (data.status === 'PENDING' || res.status === 409) {
        setPending(false)
        router.refresh()
        return
      }
      setError(dict.user.paymentError)
    } catch {
      setError(dict.user.paymentError)
    }
    setPending(false)
  }

  return (
    <>
      <Button variant="lavender" className="px-3 py-2" onClick={subscribe} disabled={pending}>
        {pending ? dict.user.loading : dict.user.goPremium}
      </Button>
      <FormError tone="lavender">{error}</FormError>
    </>
  )
}