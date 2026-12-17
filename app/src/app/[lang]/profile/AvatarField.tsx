'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import Avatar from '@/components/Avatar'
import Button from '@/components/Button'
import { FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type AvatarFieldProps = {
  initialUrl: string | null
}

type AvatarResponse = {
  error?: string
  avatarUrl?: string
}

export default function AvatarField({ initialUrl }: AvatarFieldProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState<string | null>(initialUrl)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setStatus('')
    if (file.size > 2 * 1024 * 1024) {
      setError(dict.profile.avatar_too_large)
      return
    }
    setPending(true)
    setError('')
    try {
      const body = new FormData()
      body.append('file', file)
      const res = await fetch('/api/users/me/avatar', { method: 'POST', body })
      const data = (await res.json().catch(() => ({}))) as AvatarResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok || !data.avatarUrl) {
        setError(dict.profile.avatar_error)
        return
      }
      setUrl(data.avatarUrl)
      setStatus(dict.profile.avatar_updated)
      router.refresh()
    } catch {
      setError(dict.profile.avatar_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {/* pas de boîte de taille fixe autour : c'est Avatar qui impose 120 × 120 px,
          une boîte plus petite écrasait l'image en ovale et la faisait déborder sur le bouton */}
      <Avatar src={url} size={120} alt="" />
      <Button
        variant="purple"
        className="px-3 py-1 text-sm"
        onClick={() => inputRef.current?.click()}
        disabled={pending}      >
        {pending ? dict.profile.uploading : dict.profile.change_avatar}
      </Button>
      <input
        ref={inputRef}
        className="hidden"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={onFile}
      />
      <div className="max-w-36 text-center text-sm">
        <FormError>{error}</FormError>
      </div>
      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}