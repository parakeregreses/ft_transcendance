'use client'

import { useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { CheckboxField, FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type PremiumSwitchProps = {
  artworkId: number
  initialPremium: boolean
  disabled: boolean
  title?: string
}

export default function PremiumSwitch({
  artworkId,
  initialPremium,
  disabled,
  title,
}: PremiumSwitchProps) {
  const { dict } = useDictionary()
  const [isPremium, setIsPremium] = useState(initialPremium)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.checked
    setPending(true)
    setError('')
    try {
      const res = await fetch(`/api/artworks/${artworkId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPremium: next }),
      })
      if (!res.ok) {
        setError(dict.gallery.premium_error)
      } else {
        setIsPremium(next)
        router.refresh()
      }
    } catch {
      setError(dict.gallery.premium_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <CheckboxField
        label={dict.gallery.premium}
        aria-label={title ? dict.gallery.premium_of.replace('{title}', title) : undefined}
        checked={isPremium}
        onChange={onChange}
        disabled={pending || disabled}
      />
      <FormError>{error}</FormError>
    </div>
  )
}