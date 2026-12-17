'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import ButtonLink from '@/components/ButtonLink'
import { FormError, FormField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

export type ApiKeyItem = {
  id: number
  name: string
  key: string
  createdAt: string
  lastUsedAt: string | null
}

type ApiKeysFieldProps = {
  initialKeys: ApiKeyItem[]
}

type CreateKeyResponse = {
  error?: string
  apiKey?: ApiKeyItem
}

export default function ApiKeysField({ initialKeys }: ApiKeysFieldProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [keys, setKeys] = useState<ApiKeyItem[]>(initialKeys)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [revokingId, setRevokingId] = useState<number | null>(null)
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)

  const dateFormat = new Intl.DateTimeFormat(lang, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  })
  const formatUsed = (iso: string | null) =>
    iso ? dateFormat.format(new Date(iso)) : dict.settings.never

  // création d'une clé
  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setStatus('')
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      const data = (await res.json().catch(() => ({}))) as CreateKeyResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok || !data.apiKey) {
        setError(dict.settings.create_error)
        return
      }
      setKeys((prev) => [data.apiKey!, ...prev])
      setName('')
      setStatus(dict.settings.key_created)
      router.refresh()
    } catch {
      setError(dict.settings.create_error)
    } finally {
      setPending(false)
    }
  }

  // révocation d'une clé
  async function handleRevoke(id: number) {
    setRevokingId(id)
    setError('')
    setStatus('')
    try {
      const res = await fetch(`/api/keys/${id}`, { method: 'DELETE' })
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok) {
        setError(dict.settings.revoke_error)
        return
      }
      setKeys((prev) => prev.filter((k) => k.id !== id))
      setStatus(dict.settings.key_revoked)
      nameRef.current?.focus() // le bouton cliqué disparaît : on garde le focus dans le panneau
      router.refresh()
    } catch {
      setError(dict.settings.revoke_error)
    } finally {
      setRevokingId(null)
    }
  }

  // copie dans le presse-papiers
  async function handleCopy(item: ApiKeyItem) {
    try {
      await navigator.clipboard.writeText(item.key)
      setError('')
      setCopiedId(item.id)
      setStatus(dict.settings.copied)
      setTimeout(() => {
        setCopiedId((current) => (current === item.id ? null : current))
      }, 1800)
    } catch {
      setError(dict.settings.copy_error)
    }
  }

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span>{dict.settings.keys_active.replace('{count}', String(keys.length))}</span>
        <Button
          variant="purple"
          className="px-3 py-1"
          aria-expanded={open}
          aria-controls="api-keys-panel"
          onClick={() => {
            setOpen((prev) => !prev)
            setError('')
          }}
        >
          {open ? dict.settings.close : dict.settings.manage}
        </Button>
        <ButtonLink href={`/${lang}/api-docs`} variant="purple" className="px-3 py-1">
          {dict.settings.api_docs}
        </ButtonLink>
      </div>

      {open && (
        <div id="api-keys-panel" className="flex w-full flex-col gap-3">
          <form
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={handleCreate}
            noValidate
          >
            <FormField borderColor="purple"
              ref={nameRef}
              label={dict.settings.key_label}
              hint={dict.settings.key_hint}
              wrapperClassName="flex-1"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={60}
              disabled={pending}
            />
            <Button
              type="submit"
              variant="purple"
              className="px-4 py-2"
              disabled={pending || name.trim().length < 2}
            >
              {pending ? dict.settings.loading : dict.settings.generate}
            </Button>
          </form>

          <FormError>{error}</FormError>

          {keys.length === 0 ? (
            <p>{dict.settings.no_keys}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {keys.map((item) => (
                <li key={item.id} className="flex flex-col gap-2 rounded-lg border-2 border-purple p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <strong className="break-words">{item.name}</strong>
                    <span className="text-sm">
                      {dict.settings.last_used.replace('{date}', formatUsed(item.lastUsedAt))}
                    </span>
                  </div>
                  <code className="break-all rounded border-2 border-lavender bg-white p-1 font-mono text-sm">
                    {item.key}
                  </code>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="purple"
                      className="px-3 py-1"
                      aria-label={
                        copiedId === item.id
                          ? undefined
                          : dict.settings.copy_key.replace('{name}', item.name)
                      }
                      onClick={() => handleCopy(item)}
                    >
                      {copiedId === item.id ? dict.settings.copied : dict.settings.copy}
                    </Button>
                    <Button
                      variant="purple"
                      className="px-3 py-1"
                      aria-label={
                        revokingId === item.id
                          ? undefined
                          : dict.settings.revoke_key.replace('{name}', item.name)
                      }
                      onClick={() => handleRevoke(item.id)}
                      disabled={revokingId === item.id}
                    >
                      {revokingId === item.id ? dict.settings.loading : dict.settings.revoke}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}