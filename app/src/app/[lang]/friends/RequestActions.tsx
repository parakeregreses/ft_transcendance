'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { useDictionary } from '@/components/DictionaryProvider'
import { translateApiError } from '@/lib/translate-error'

type RequestActionsProps = {
    friendshipId: number
    kind: 'incoming' | 'outgoing'
}

type ActionResponse = {
    code?: string // identifiant de l'erreur, traduit avec dict.api_errors
    error?: string
}

export default function RequestActions({ friendshipId, kind }: RequestActionsProps) {
    const router = useRouter()
	const { lang, dict } = useDictionary()
    const [pending, setPending] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const onFriendshipUpdated = () => router.refresh()
        window.addEventListener('friendship-updated', onFriendshipUpdated)
        return () => {
            window.removeEventListener('friendship-updated', onFriendshipUpdated)
        }
    }, [router])

    async function send(url: string, init: RequestInit, fallback: string) {
        setPending(true)
        setError('')
        try {
            const res = await fetch(url, init)
            const data = await res.json().catch(() => ({})) as ActionResponse
            if (res.status === 401) {
                window.location.href = `/${lang}`
                return
            }
            if (res.status === 409) {
                router.refresh()
                return
            }
            if (!res.ok) {
                setError(translateApiError(dict.api_errors, data.code, fallback))
                setPending(false)
                return
            }
            router.refresh()
        } catch {
            setError(fallback)
            setPending(false)
        }
    }

    function respond(action: 'ACCEPT' | 'REJECT', fallback: string) {
        return send(`/api/friends/${friendshipId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action }),
        }, fallback)
    }

    const buttonClass = 'px-3 py-1 text-sm disabled:opacity-50'

    return (
        <div className="flex flex-col items-end gap-1">
            <div className="flex gap-2">
                {kind === 'incoming' ? (
                    <>
                        <Button
                            variant="lavender"
                            className={buttonClass}
                            disabled={pending}
                            onClick={() => respond('ACCEPT', dict.friends.error)}
                        >
                            {dict.friends.accept}
                        </Button>
                        <Button
                            variant="lavender"
                            className={buttonClass}
                            disabled={pending}
                            onClick={() => respond('REJECT', dict.friends.error)}
                        >
                            {dict.friends.decline}
                        </Button>
                    </>
                ) : (
                    <Button
                        variant="lavender"
                        className={buttonClass}
                        disabled={pending}
                        onClick={() => send(`/api/friends/${friendshipId}?status=PENDING`, { method: 'DELETE' }, dict.friends.error)}
                    >
                        {dict.friends.cancel}
                    </Button>
                )}
            </div>
            {error && (
                <p role="alert" className="text-sm font-bold text-lavender">
                    {error}
                </p>
            )}
        </div>
    )
}