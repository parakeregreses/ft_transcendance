'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { useDictionary } from '@/components/DictionaryProvider'

const ROLES = ['USER', 'MODERATOR', 'ADMIN'] as const
type Role = (typeof ROLES)[number]

export type ListedUser = {
  id: number
  username: string
  email: string
  role: Role
}

type UserRowProps = {
  user: ListedUser
  isSelf: boolean
}

export default function UserRow({ user, isSelf }: UserRowProps) {
  const { dict } = useDictionary()
  const router = useRouter()
  const [role, setRole] = useState<Role>(user.role)
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const deleteRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  // remplace {username} dans les textes du dictionnaire
  const fill = (template: string) => template.replace('{username}', user.username)

  // gestion du focus : on ne le perd pas quand les boutons changent
  useEffect(() => {
    if (confirming) {
      confirmRef.current?.focus()
    } else if (returnFocus.current) {
      deleteRef.current?.focus()
      returnFocus.current = false
    }
  }, [confirming])

  function cancel() {
    returnFocus.current = true
    setConfirming(false)
  }

  async function changeRole(next: Role) {
    const previous = role
    setRole(next)
    setError('')
    setPending(true)
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: next }),
      })
      if (!res.ok) {
        setRole(previous)
        setError(dict.admin.role_error)
        return
      }
      router.refresh()
    } catch {
      setRole(previous)
      setError(dict.admin.role_error)
    } finally {
      setPending(false)
    }
  }

  async function remove() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, { method: 'DELETE' })
      if (!res.ok) {
        setError(dict.admin.delete_error)
        return
      }
      setConfirming(false)
      router.refresh()
    } catch {
      setError(dict.admin.delete_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-2 border-b border-purple/30 py-2 md:grid-cols-[1fr_1.4fr_auto_auto]">
      <span className="min-w-0 break-words">
        {user.username}
        {isSelf ? ` ${dict.admin.you}` : ''}
      </span>
      <span className="col-span-full min-w-0 break-words md:col-span-1">
        {user.email}
      </span>
      <select
        value={role}
        disabled={isSelf || pending}
        aria-label={fill(dict.admin.role_of)}
        onChange={(event) => changeRole(event.target.value as Role)}
        className="rounded border-2 border-purple bg-white px-2 py-1 text-purple focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple disabled:opacity-60"
      >
        {ROLES.map((item) => (
          <option key={item} value={item}>
            {dict.admin.roles[item]}
          </option>
        ))}
      </select>
      {isSelf ? null : confirming ? (
        <span role="group" aria-label={fill(dict.admin.delete_user)} className="flex gap-2">
          <Button
            ref={confirmRef}
            variant="purple"
            className="px-3 py-1"
            onClick={remove}
            disabled={pending}
          >
            {dict.admin.confirm_delete}
          </Button>
          <Button
            variant="purple"
            className="px-3 py-1"
            onClick={cancel}
            disabled={pending}
          >
            {dict.admin.cancel}
          </Button>
        </span>
      ) : (
        <Button
          ref={deleteRef}
          variant="purple"
          className="px-3 py-1"
          onClick={() => setConfirming(true)}
          disabled={pending}
          aria-label={fill(dict.admin.delete_user)}
        >
          {dict.admin.delete}
        </Button>
      )}
      {error && (
        <p role="alert" className="col-span-full text-purple">
          {error}
        </p>
      )}
    </li>
  )
}