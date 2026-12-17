'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { FormError, FormField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type EmailFieldProps = {
  email: string
}

type EmailResponse = {
  error?: string
  newEmail?: string
}

export default function EmailField({ email }: EmailFieldProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [draft, setDraft] = useState(email)

  const inputRef = useRef<HTMLInputElement>(null)
  const changeRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
    } else if (returnFocus.current) {
      changeRef.current?.focus()
      returnFocus.current = false
    }
  }, [editing])

  function cancel() {
    setError('')
    setDraft(email)
    returnFocus.current = true
    setEditing(false)
  }

  function startEdit() {
    setNotice('')
    setError('')
    setDraft(email)
    setEditing(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/users/me/email', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newEmail: draft }),
      })
      const data = (await res.json().catch(() => ({}))) as EmailResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok) {
        setError(dict.settings.email_error)
        return
      }
      setNotice(dict.settings.email_sent.replace('{email}', data.newEmail || draft))
      setDraft(email)
      returnFocus.current = true
      setEditing(false)
    } catch {
      setError(dict.settings.email_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {/* justify-between : le bouton part en fin de ligne, aligné avec ceux des autres paramètres */}
      <div className="flex w-full items-center justify-between gap-3">
        <span className="min-w-0 break-all">{email}</span>
        {!editing && (
          <Button ref={changeRef} variant="purple" className="shrink-0 px-3 py-1" onClick={startEdit}>
            {dict.settings.change}
          </Button>
        )}
      </div>
      {/* message visible et annoncé : le lien de confirmation a été envoyé */}
      <p role="status" className="empty:hidden">
        {notice}
      </p>
      {editing && (
        <form className="flex w-full max-w-sm flex-col gap-2" onSubmit={save} noValidate>
          <FormField borderColor="purple"
            ref={inputRef}
            label={dict.settings.new_email}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            type="email"
            autoComplete="email"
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
      )}
    </div>
  )
}