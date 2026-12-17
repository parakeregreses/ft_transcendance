'use client'

import { useRef, useState } from 'react'
import Button from '@/components/Button'
import { FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'
import { useRouter } from 'next/navigation'

type CancelButtonProps = {
  username: string
  daysLeft: number
  renewalStopped?: boolean
}

export default function CancelButton({
  username,
  daysLeft,
  renewalStopped = false,
}: CancelButtonProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [stopped, setStopped] = useState(renewalStopped)
  const [error, setError] = useState('')
  const textRef = useRef<HTMLParagraphElement>(null)

  async function stopRenewal() {
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/stripe/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (res.ok) {
        setStopped(true)
        // le bouton disparaît : le focus passe au texte d'état, qui est ensuite annoncé
        setTimeout(() => textRef.current?.focus(), 0)
        return
      }
      setError(dict.user.stopRenewalError)
    } catch {
      setError(dict.user.stopRenewalError)
    } finally {
      setPending(false)
    }
  }

  // « 1 jour restant » / « 2 jours restants », selon les règles de la langue
  const plural = new Intl.PluralRules(lang).select(daysLeft)
  const dayLabel = (plural === 'one' ? dict.user.daysLeftOne : dict.user.daysLeftOther).replace(
    '{count}',
    String(daysLeft)
  )

  return (
    <>
      <p ref={textRef} tabIndex={-1} role="status" className="outline-none">
        {dict.user.subscribed} · {dayLabel}
        {stopped ? ` · ${dict.user.renewalStopped}` : ''}
      </p>
      {!stopped && (
        <Button variant="lavender" className="px-3 py-2" onClick={stopRenewal} disabled={pending}>
          {pending ? dict.user.loading : dict.user.stopRenewal}
        </Button>
      )}
      <FormError tone="lavender">{error}</FormError>
    </>
  )
}