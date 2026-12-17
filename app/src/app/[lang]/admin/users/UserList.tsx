'use client'

import { useState } from 'react'
import { useDictionary } from '@/components/DictionaryProvider'
import UserRow, { type ListedUser } from './UserRow'

type UserListProps = {
  users: ListedUser[]
  selfId: number
}

export default function UserList({ users, selfId }: UserListProps) {
  const { dict } = useDictionary()
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const shown = needle
    ? users.filter((user) => user.username.toLowerCase().includes(needle))
    : users

  // phrase annoncée par les lecteurs d'écran quand le filtre change
  const status = !needle
    ? ''
    : shown.length === 0
      ? dict.admin.no_users
      : `${shown.length} ${dict.admin.users_found}`

  return (
    <>
      <input
        type="search"
        dir="auto"
        value={query}
        placeholder={dict.admin.filter_label}
        aria-label={dict.admin.filter_label}
        onChange={(event) => setQuery(event.target.value)}
        className="mb-3 block w-full max-w-64 rounded border-2 border-purple bg-white px-2 py-1 text-base text-black placeholder:text-purple focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
      />
      <p role="status" className="sr-only">
        {status}
      </p>
      {shown.length === 0 ? (
        <p className="text-red">{dict.admin.no_users}</p>
      ) : (
        <ul>
          {shown.map((user) => (
            <UserRow key={user.id} user={user} isSelf={user.id === selfId} />
          ))}
        </ul>
      )}
    </>
  )
}