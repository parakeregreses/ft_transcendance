'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type FriendStatus = 'NONE' | 'PENDING' | 'INCOMING' | 'FRIENDS'

type FriendButtonProps = {
  username: string
  friendshipId: number | null
  status: FriendStatus
}

type FriendshipResponse = {
  error?: string
  status?: string
  friendship?: { id: number; status: string }
}

export default function FriendButton({ username, friendshipId, status }: FriendButtonProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [current, setCurrent] = useState(status)
  const [id, setId] = useState(friendshipId)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const primaryRef = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)

  // keep local state synced when server props refresh
  useEffect(() => {
    setCurrent(status)
    setId(friendshipId)
  }, [status, friendshipId])

  // refresh button state when a live friend request event arrives
  useEffect(() => {
    const onFriendshipUpdated = () => router.refresh()
    window.addEventListener('friendship-updated', onFriendshipUpdated)
    return () => {
      window.removeEventListener('friendship-updated', onFriendshipUpdated)
    }
  }, [router])

  // après une action, le focus revient sur le bouton principal
  useEffect(() => {
    if (!pending && refocus.current) {
      primaryRef.current?.focus()
      refocus.current = false
    }
  }, [pending, current])

  async function addFriend() {
    setPending(true)
    setError('')
    setMessage('')
    refocus.current = true
    try {
      const res = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      const data = (await res.json().catch(() => ({}))) as FriendshipResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok || !data.friendship) {
        setError(dict.user.requestError)
        return
      }
      const accepted = data.friendship.status === 'ACCEPTED'
      setId(data.friendship.id)
      setCurrent(accepted ? 'FRIENDS' : 'PENDING')
      setMessage(accepted ? dict.user.friendAccepted : dict.user.friendRequestSent)
      router.refresh()
    } catch {
      setError(dict.user.requestError)
    } finally {
      setPending(false)
    }
  }

  async function removeFriend() {
    if (!id) return
    const wasPending = current === 'PENDING'
    setPending(true)
    setError('')
    setMessage('')
    refocus.current = true
    try {
      const url = wasPending ? `/api/friends/${id}?status=PENDING` : `/api/friends/${id}`
      const res = await fetch(url, { method: 'DELETE' })
      const data = (await res.json().catch(() => ({}))) as FriendshipResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (res.status === 409 && wasPending) {
        if (data.status === 'ACCEPTED') {
          setCurrent('FRIENDS')
          setMessage(dict.user.friendAccepted)
        } else {
          setId(null)
          setCurrent('NONE')
        }
        router.refresh()
        return
      }
      if (!res.ok) {
        setError(wasPending ? dict.user.cancelRequestError : dict.user.removeFriendError)
        return
      }
      setId(null)
      setCurrent('NONE')
      setMessage(wasPending ? dict.user.friendRequestCancelled : dict.user.friendRemoved)
      router.refresh()
    } catch {
      setError(wasPending ? dict.user.cancelRequestError : dict.user.removeFriendError)
    } finally {
      setPending(false)
    }
  }

  async function respond(action: 'ACCEPT' | 'REJECT') {
    if (!id) return
    setPending(true)
    setError('')
    setMessage('')
    refocus.current = true
    try {
      const res = await fetch(`/api/friends/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok) {
        setError(action === 'ACCEPT' ? dict.user.acceptError : dict.user.declineError)
        return
      }
      if (action === 'ACCEPT') {
        setCurrent('FRIENDS')
        setMessage(dict.user.friendAccepted)
      } else {
        setId(null)
        setCurrent('NONE')
        setMessage(dict.user.friendDeclined)
      }
      router.refresh()
    } catch {
      setError(action === 'ACCEPT' ? dict.user.acceptError : dict.user.declineError)
    } finally {
      setPending(false)
    }
  }

  const label =
    current === 'FRIENDS'
      ? dict.user.removeFriend
      : current === 'PENDING'
        ? dict.user.cancelRequest
        : dict.user.addFriend

  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      {current === 'INCOMING' ? (
        <div className="flex flex-wrap gap-2">
          <Button
            ref={primaryRef}
            variant="purple"
            className="min-w-34 px-3 py-1"
            onClick={() => respond('ACCEPT')}
            disabled={pending}
          >
            {dict.user.accept}
          </Button>
          <Button
            variant="purple"
            className="min-w-34 px-3 py-1"
            onClick={() => respond('REJECT')}
            disabled={pending}
          >
            {dict.user.decline}
          </Button>
        </div>
      ) : (
        <Button
          ref={primaryRef}
          variant={current === 'NONE' ? 'purple' : 'outline'}
          className="min-w-34 px-3 py-1"
          onClick={current === 'NONE' ? addFriend : removeFriend}
          disabled={pending}
        >
          {label}
        </Button>
      )}
      <FormError>{error}</FormError>
      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {message}
      </p>
    </div>
  )
}