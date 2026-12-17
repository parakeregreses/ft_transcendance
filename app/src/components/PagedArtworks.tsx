'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Image from 'next/image'
import Card from '@/components/Card'
import { FormError } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'
import Link from 'next/link';
import LoadMoreButton from '@/components/LoadMoreButton';
import PremiumSwitch from '@/components/PremiumSwitch';
import { PAGE_SIZE } from '@/lib/pageSize';
import type { PagedArtwork } from '@/lib/pagedLists';

type PagedArtworksProps = {
  author: string
  initialArtworks: PagedArtwork[]
  initialHasMore: boolean
  showSwitch: boolean
  switchDisabled: boolean
}

type ArtworksResponse = {
  artworks?: PagedArtwork[]
  hasMore?: boolean
}

export default function PagedArtworks({
  author,
  initialArtworks,
  initialHasMore,
  showSwitch,
  switchDisabled,
}: PagedArtworksProps) {
  const { lang, dict } = useDictionary()
  const uid = useId()
  const [artworks, setArtworks] = useState(initialArtworks)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const focusIdRef = useRef<number | null>(null)

  // après un chargement : le focus va sur la première nouvelle œuvre
  useEffect(() => {
    if (focusIdRef.current !== null) {
      document.getElementById(`${uid}-${focusIdRef.current}`)?.focus()
      focusIdRef.current = null
    }
  }, [artworks, uid])

  async function handleLoadMore() {
    if (isLoading || !hasMore || artworks.length === 0) return
    const last = artworks[artworks.length - 1]
    setIsLoading(true)
    setError('')
    setStatus('')
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        cursor: String(last.id),
      })
      const res = await fetch(`/api/users/${encodeURIComponent(author)}/artworks?${params}`)
      if (!res.ok) {
        setError(dict.artworklist.load_error)
        return
      }
      const data = (await res.json()) as ArtworksResponse
      const next = data.artworks
      if (Array.isArray(next)) {
        focusIdRef.current = next[0]?.id ?? null
        setArtworks((prev) => [...prev, ...next])
        setHasMore(Boolean(data.hasMore))
        setStatus(`${next.length} ${dict.artworklist.loaded}`)
      }
    } catch {
      setError(dict.artworklist.load_error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
        {artworks.map((art) => (
          <li key={art.id}>
            <Card color="purple" background="lavender">
              <Link
                id={`${uid}-${art.id}`}
                href={`/${lang}/artwork/${art.id}`}
                className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-purple"
              >
                {art.isLocked ? (
                  <Image
                    src="/img/lock.svg"
                    alt={dict.artworklist.locked}
                    width={120}
                    height={120}
                    className="h-30 w-full object-contain p-6"
                  />
                ) : (
                  <Image
                    src={art.imageUrl}
                    alt={art.title}
                    width={280}
                    height={240}
                    unoptimized
                    className="h-30 w-full object-cover"
                  />
                )}
                <p className="break-words p-2 font-bold">{art.title}</p>
              </Link>
              {showSwitch && (
                <div className="mt-auto p-2 pt-0">
                  <PremiumSwitch
                    artworkId={art.id}
                    initialPremium={art.isPremium}
                    disabled={switchDisabled}
                    title={art.title}
                  />
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>

      {hasMore && (
        <LoadMoreButton
          className="mt-4"
          onClick={handleLoadMore}
          isLoading={isLoading}
          label={dict.artworklist.load_more}
        />
      )}
      <FormError tone="lavender">{error}</FormError>
      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </>
  )
}