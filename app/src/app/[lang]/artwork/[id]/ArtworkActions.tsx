'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import Card from '@/components/Card'
import { FormField, FormError, TextAreaField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type ArtworkActionsProps = {
  artworkId: number
  title: string
  description: string | null
  redirectTo: string
  showReason: boolean
}

export default function ArtworkActions({
  artworkId,
  title,
  description,
  redirectTo,
  showReason,
}: ArtworkActionsProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [titleValue, setTitleValue] = useState(title)
  const [descriptionValue, setDescriptionValue] = useState(description ?? '')
  const [titleError, setTitleError] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [reason, setReason] = useState('')

  const editBtnRef = useRef<HTMLButtonElement>(null)
  const deleteBtnRef = useRef<HTMLButtonElement>(null)
  const cancelDeleteRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const reasonRef = useRef<HTMLTextAreaElement>(null)
  const returnFocus = useRef<'edit' | 'delete' | null>(null)

  // gestion du focus : on ne le perd pas quand les boutons changent
  useEffect(() => {
    if (editing) {
      titleRef.current?.focus()
    } else if (confirmingDelete) {
      if (showReason) reasonRef.current?.focus()
      else cancelDeleteRef.current?.focus()
    } else if (returnFocus.current) {
      if (returnFocus.current === 'edit') editBtnRef.current?.focus()
      else deleteBtnRef.current?.focus()
      returnFocus.current = null
    }
  }, [editing, confirmingDelete, showReason])

  function cancelEdit() {
    setTitleValue(title)
    setDescriptionValue(description ?? '')
    setTitleError('')
    setError('')
    returnFocus.current = 'edit'
    setEditing(false)
  }

  function cancelDelete() {
    setReason('')
    setError('')
    returnFocus.current = 'delete'
    setConfirmingDelete(false)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setTitleError('')
    setError('')
    const nextTitle = titleValue.trim()
    if (!nextTitle || nextTitle.length > 100) {
      setTitleError(dict.artwork.title_invalid)
      return
    }
    if (descriptionValue.length > 1000) {
      setError(dict.artwork.description_invalid)
      return
    }

    setPending(true)
    try {
      const res = await fetch(`/api/artworks/${artworkId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: nextTitle,
          description: descriptionValue.trim() || null,
        }),
      })
      if (res.status === 401) {
        router.push(`/${lang}/`)
        return
      }
      if (!res.ok) {
        setError(dict.artwork.update_error)
        return
      }
      returnFocus.current = 'edit'
      setEditing(false)
      router.refresh()
    } catch {
      setError(dict.artwork.update_error)
    } finally {
      setPending(false)
    }
  }

  async function remove() {
    if (pending) return
    setError('')
    if (reason.trim().length > 300) {
      setError(dict.artwork.reason_invalid)
      return
    }
    setPending(true)
    try {
      const res = await fetch(`/api/artworks/${artworkId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() }),
      })
      if (res.status === 401) {
        router.push(`/${lang}/`)
        return
      }
      if (!res.ok) {
        setError(dict.artwork.delete_error)
        return
      }
      router.push(redirectTo)
      router.refresh()
    } catch {
      setError(dict.artwork.delete_error)
    } finally {
      setPending(false)
    }
  }

  if (editing) {
    return (
      <Card color="darkgreen" background="yellow">
        <form className="flex flex-col gap-4 p-4" onSubmit={save}>
          <FormField borderColor="darkgreen"
            ref={titleRef}
            label={dict.artwork.title_label}
            type="text"
            maxLength={100}
            value={titleValue}
            onChange={(event) => setTitleValue(event.target.value)}
            error={titleError || undefined}
            required
          />
          <TextAreaField borderColor="darkgreen"
            label={dict.artwork.description_label}
            maxLength={1000}
            rows={4}
            value={descriptionValue}
            onChange={(event) => setDescriptionValue(event.target.value)}
          />
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="darkgreen" className="px-4 py-2" disabled={pending}>
              {dict.artwork.save}
            </Button>
            <Button variant="darkgreen" className="px-4 py-2" disabled={pending} onClick={cancelEdit}>
              {dict.artwork.cancel}
            </Button>
          </div>
        </form>
      </Card>
    )
  }

  if (confirmingDelete) {
    return (
      <Card color="darkgreen" background="yellow">
        <div className="flex flex-col gap-4 p-4">
          <p role="alert" className="font-bold text-dark-green">
            {dict.artwork.confirm_delete}
          </p>
          {showReason && (
            <TextAreaField borderColor="darkgreen"
              ref={reasonRef}
              label={dict.artwork.reason_label}
              maxLength={300}
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          )}
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-3">
            <Button variant="darkgreen" className="px-4 py-2" onClick={remove} disabled={pending}>
              {pending ? dict.artwork.deleting : dict.artwork.delete}
            </Button>
            <Button
              ref={cancelDeleteRef}
              variant="darkgreen"
              className="px-4 py-2"
              onClick={cancelDelete}
              disabled={pending}
            >
              {dict.artwork.cancel}
            </Button>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <div className="flex flex-wrap gap-3">
      <Button
        ref={editBtnRef}
        variant="green"
        className="px-4 py-2"
        onClick={() => setEditing(true)}
        disabled={pending}
      >
        {dict.artwork.edit}
      </Button>
      <Button
        ref={deleteBtnRef}
        variant="green"
        className="px-4 py-2"
        onClick={() => setConfirmingDelete(true)}
        disabled={pending}
      >
        {dict.artwork.delete}
      </Button>
    </div>
  )
}