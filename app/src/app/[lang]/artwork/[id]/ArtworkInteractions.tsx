'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import Avatar from '@/components/Avatar'
import Button from '@/components/Button'
import Card from '@/components/Card'
import { FormField, FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

export interface CommentItem {
  id: number
  content: string
  createdAt: string
  user: {
    id: number
    username: string
    avatarUrl: string | null
  }
}

interface ArtworkInteractionsProps {
  artworkId: number
  initialLiked: boolean
  initialLikesCount: number
  initialComments: CommentItem[]
}

export default function ArtworkInteractions({
  artworkId,
  initialLiked,
  initialLikesCount,
  initialComments,
}: ArtworkInteractionsProps) {
  const { lang, dict } = useDictionary()
  const [liked, setLiked] = useState<boolean>(initialLiked)
  const [likesCount, setLikesCount] = useState<number>(initialLikesCount)
  const [isLiking, setIsLiking] = useState<boolean>(false)

  const [comments, setComments] = useState<CommentItem[]>(initialComments)
  const [commentText, setCommentText] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [error, setError] = useState<string>('')
  const [status, setStatus] = useState<string>('')

  const dateFormat = new Intl.DateTimeFormat(lang, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  })

  // like / unlike
  const handleToggleLike = async () => {
    if (isLiking) return
    setIsLiking(true)
    try {
      const res = await fetch(`/api/artworks/${artworkId}/like`, { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        setLiked(Boolean(data.liked))
        if (typeof data.likesCount === 'number') {
          setLikesCount(data.likesCount)
        }
      }
    } catch {
      // erreur réseau ignorée pour le like
    } finally {
      setIsLiking(false)
    }
  }

  // nouveau commentaire
  const handleCommentSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setStatus('')
    if (!commentText.trim() || isSubmitting) return

    setIsSubmitting(true)
    try {
      const res = await fetch(`/api/artworks/${artworkId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: commentText.trim() }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(dict.artwork.comment_error)
        return
      }
      if (data?.comment) {
        setComments((prev) => [...prev, data.comment])
      }
      setCommentText('')
      setStatus(dict.artwork.comment_posted)
    } catch {
      setError(dict.artwork.comment_error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div>
        <Button
          variant="green"
          className="px-4 py-2"
          onClick={handleToggleLike}
          disabled={isLiking}
          aria-pressed={liked}
        >
          <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {dict.artwork.like} ({likesCount})
        </Button>
      </div>

      <Card color="darkgreen" background="green">
        <section aria-labelledby="comments-title" className="flex flex-col gap-4 p-4">
          <h2 id="comments-title" className="text-2xl font-bold">
            {dict.artwork.comments} ({comments.length})
          </h2>

          {comments.length === 0 ? (
            <p>{dict.artwork.no_comments}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {comments.map((c) => (
                <li key={c.id} className="rounded-lg border-2 border-dark-green p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Avatar src={c.user.avatarUrl} size={28} alt="" />
                    <Link
                      href={`/${lang}/user/${c.user.username}`}
                      className="font-bold underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
                    >
                      {c.user.username}
                    </Link>
                    <time dateTime={c.createdAt} className="text-sm">
                      {dateFormat.format(new Date(c.createdAt))}
                    </time>
                  </div>
                  <p className="mt-1 whitespace-pre-line break-words">{c.content}</p>
                </li>
              ))}
            </ul>
          )}

          <form className="flex flex-col gap-3" onSubmit={handleCommentSubmit}>
            <FormError>{error}</FormError>
            <FormField borderColor="darkgreen"
              label={dict.artwork.write_comment}
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={500}
              required
            />
            <div>
              <Button type="submit" variant="darkgreen" className="px-4 py-2" disabled={isSubmitting}>
                {isSubmitting ? dict.artwork.posting : dict.artwork.post}
              </Button>
            </div>
            {/* annoncé par les lecteurs d'écran */}
            <p role="status" className="sr-only">
              {status}
            </p>
          </form>
        </section>
      </Card>
    </>
  )
}