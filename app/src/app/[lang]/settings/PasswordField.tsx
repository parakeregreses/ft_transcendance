'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { FormError, FormField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type PasswordFieldProps = {
  hasPassword: boolean
}

export default function PasswordField({ hasPassword }: PasswordFieldProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [mismatch, setMismatch] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const currentRef = useRef<HTMLInputElement>(null)
  const newRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)
  const changeRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  useEffect(() => {
    if (editing) {
      if (hasPassword) currentRef.current?.focus()
      else newRef.current?.focus()
    } else if (returnFocus.current) {
      changeRef.current?.focus()
      returnFocus.current = false
    }
  }, [editing, hasPassword])

  function close() {
    setError('')
    setMismatch('')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    returnFocus.current = true
    setEditing(false)
  }

  function startEdit() {
    setStatus('')
    setError('')
    setMismatch('')
    setEditing(true)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMismatch('')
    if (newPassword !== confirmPassword) {
      setMismatch(dict.settings.password_mismatch)
      confirmRef.current?.focus()
      return
    }
    setPending(true)
    try {
      const res = await fetch('/api/users/me/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok) {
        setError(dict.settings.password_error)
        return
      }
      setStatus(dict.settings.password_updated)
      close()
    } catch {
      setError(dict.settings.password_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {!editing && (
        // self-end : pas de texte à afficher, le bouton se place seul en fin de ligne comme les autres
        <Button ref={changeRef} variant="purple" className="self-end px-3 py-1" onClick={startEdit}>
          {dict.settings.change}
        </Button>
      )}
      <p role="status" className="empty:hidden">
        {status}
      </p>
      {editing && (
        <form className="flex w-full max-w-sm flex-col gap-3" onSubmit={save} noValidate>
          {hasPassword && (
            <FormField borderColor="purple"
              ref={currentRef}
              label={dict.settings.current_password}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
              disabled={pending}
              required
            />
          )}
          <FormField borderColor="purple"
            ref={newRef}
            label={dict.settings.new_password}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            type="password"
            autoComplete="new-password"
            maxLength={72}
            disabled={pending}
            required
          />
          <FormField borderColor="purple"
            ref={confirmRef}
            label={dict.settings.confirm_password}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            type="password"
            autoComplete="new-password"
            maxLength={72}
            error={mismatch || undefined}
            disabled={pending}
            required
          />
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="purple" className="px-4 py-1" disabled={pending}>
              {pending ? dict.settings.saving : dict.settings.save}
            </Button>
            <Button variant="purple" className="px-4 py-1" onClick={close} disabled={pending}>
              {dict.settings.cancel}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}