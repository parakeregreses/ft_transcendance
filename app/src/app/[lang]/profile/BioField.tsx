'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { FormError, TextAreaField } from '@/components/Form'
import { BIO_MAX_LENGTH } from '@/lib/limits'
import { useDictionary } from '@/components/DictionaryProvider'

type BioFieldProps = {
  initialBio: string | null
}

type ProfileResponse = {
  error?: string
  user?: { bio?: string | null }
}

export default function BioField({ initialBio }: BioFieldProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [bio, setBio] = useState(initialBio ?? '')
  const [draft, setDraft] = useState(bio)
  const [editing, setEditing] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const pencilRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  // focus : dans le champ à l'ouverture, sur le crayon à la fermeture
  useEffect(() => {
    if (editing) {
      textareaRef.current?.focus()
    } else if (returnFocus.current) {
      pencilRef.current?.focus()
      returnFocus.current = false
    }
  }, [editing])

  function startEdit() {
    setDraft(bio)
    setError('')
    setStatus('')
    setEditing(true)
  }

  function cancel() {
    setDraft(bio)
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
        body: JSON.stringify({ bio: draft }),
      })
      const data = (await res.json().catch(() => ({}))) as ProfileResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok) {
        setError(dict.profile.bio_error)
        return
      }
      const next = data.user?.bio ?? ''
      setBio(next)
      setDraft(next)
      returnFocus.current = true
      setEditing(false)
      setStatus(dict.profile.bio_saved)
      router.refresh()
    } catch {
      setError(dict.profile.bio_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      {editing ? (
        <form className="flex flex-col gap-2" onSubmit={save}>
          <TextAreaField borderColor="purple"
            ref={textareaRef}
            label={dict.profile.bio}
            hideLabel
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={BIO_MAX_LENGTH}
            hint={dict.profile.bio_counter
              .replace('{count}', String(draft.length))
              .replace('{max}', String(BIO_MAX_LENGTH))}
            rows={4}
            disabled={pending}
          />
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="purple" className="px-4 py-1" disabled={pending}>
              {pending ? dict.profile.saving : dict.profile.save}
            </Button>
            <Button variant="purple" className="px-4 py-1" onClick={cancel} disabled={pending}>
              {dict.profile.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-start gap-2">
          {/* min-w-0 + flex-1 : le texte peut rétrécir à côté du crayon ; wrap-anywhere : coupe les mots trop longs */}
          <span className="min-w-0 flex-1 whitespace-pre-line wrap-anywhere">
            {bio.trim() ? bio : dict.profile.no_bio}
          </span>
          <Button
            ref={pencilRef}
            variant="purple"
            className="size-8 shrink-0 p-1"
            onClick={startEdit}
            aria-label={dict.profile.edit_bio}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-full">
              <path d="M4 20h4l11-11-4-4L4 16v4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M13 7l4 4" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </Button>
        </div>
      )}
      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}