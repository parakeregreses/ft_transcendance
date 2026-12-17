'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type MonetizationButtonProps = {
  status: 'OFF' | 'ACTIVE'
  stripeAccountId: string | null
  chargesEnabled: boolean
  waiting: boolean
  returnTo: 'gallery' | 'settings'
  className?: string
}

export default function MonetizationButton({
  status,
  stripeAccountId,
  chargesEnabled,
  waiting,
  returnTo,
  className = '',
}: MonetizationButtonProps) {
  const { dict } = useDictionary()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  async function turnPublic() {
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/stripe/public', { method: 'POST' })
      if (!res.ok) setError(dict.monetization.error)
      else router.refresh()
    } catch {
      setError(dict.monetization.error)
    }
    setPending(false)
  }

  async function turnPaid() {
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/stripe/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnTo }),
      })
      const data = (await res.json().catch(() => null)) as { url?: string } | null
      if (data?.url) {
        // on part vers Stripe : le bouton reste bloqué pendant la redirection
        window.location.href = data.url
        return
      }
      if (!res.ok) setError(dict.monetization.error)
      else router.refresh()
    } catch {
      setError(dict.monetization.error)
    }
    setPending(false)
  }

  const isActive = status === 'ACTIVE'

  // information, pas une action : un texte plutôt qu'un bouton désactivé
  if (!isActive && waiting) {
    return (
      <p role="status" className="rounded-lg border-2 border-purple px-4 py-2 font-bold">
        {dict.monetization.waiting}
      </p>
    )
  }

  const label = isActive
    ? dict.monetization.go_public
    : stripeAccountId && !chargesEnabled
      ? dict.monetization.finish_stripe
      : dict.monetization.go_paid

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="purple"
        className={`px-4 py-2 ${className}`}
        onClick={isActive ? turnPublic : turnPaid}
        disabled={pending}
      >
        {pending ? dict.monetization.loading : label}
      </Button>
      <FormError>{error}</FormError>
    </div>
  )
}