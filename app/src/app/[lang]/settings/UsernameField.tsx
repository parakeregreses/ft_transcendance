'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import EditButton from '@/components/EditButton'
import { FormError, FormField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type UsernameFieldProps = {
  initialUsername: string
}

type ProfileResponse = {
  error?: string
  user?: { username?: string }
}

export default function UsernameField({ initialUsername }: UsernameFieldProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [username, setUsername] = useState(initialUsername)
  const [draft, setDraft] = useState(username)
  const [editing, setEditing] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const inputRef = useRef<HTMLInputElement>(null)
  const pencilRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  // focus : dans le champ à l'ouverture, sur le crayon à la fermeture
  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
    } else if (returnFocus.current) {
      pencilRef.current?.focus()
      returnFocus.current = false
    }
  }, [editing])

  function startEdit() {
    setDraft(username)
    setError('')
    setStatus('')
    setEditing(true)
  }

  function cancel() {
    setDraft(username)
    setError('')
    returnFocus.current = true
    setEditing(false)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setStatus('')
    try {
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: draft }),
      })
      const data = (await res.json().catch(() => ({}))) as ProfileResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok || !data.user?.username) {
        setError(dict.settings.username_error)
        return
      }
      setUsername(data.user.username)
      setDraft(data.user.username)
      returnFocus.current = true
      setEditing(false)
      setStatus(dict.settings.username_saved)
      router.refresh()
    } catch {
      setError(dict.settings.username_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      {editing ? (
        <form className="flex flex-col gap-2" onSubmit={save} noValidate>
          <FormField borderColor="purple"
            ref={inputRef}
            label={dict.settings.username_label}
            hideLabel
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={20}
            autoComplete="username"
            disabled={pending}
            required
          />
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="purple" className="px-4 py-1" disabled={pending}>
              {pending ? dict.settings.saving : dict.settings.save}
            </Button>
            <Button variant="purple" className="px-4 py-1" onClick={cancel} disabled={pending}>
              {dict.settings.cancel}
            </Button>
          </div>
        </form>
      ) : (
        // justify-between : le bouton part en fin de ligne, aligné avec ceux des autres paramètres
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 break-words">{username}</span>
          <EditButton
            ref={pencilRef}
            onClick={startEdit}
            aria-label={dict.settings.edit_username}
          />
        </div>
      )}
      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}