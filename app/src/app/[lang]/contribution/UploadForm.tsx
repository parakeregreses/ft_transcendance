'use client'

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import Image from 'next/image'
import Button from '@/components/Button'
import { CheckboxField, FormError, FormField, TextAreaField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'
import { useRouter } from 'next/navigation';

const MAX_BYTES = 5 * 1024 * 1024

type UploadFormProps = {
  canBePremium: boolean
}

export default function UploadForm({ canBePremium }: UploadFormProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isPremium, setIsPremium] = useState(false)
  const [titleError, setTitleError] = useState('')
  const [fileError, setFileError] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const titleRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // libère l'aperçu quand il change ou quand on quitte la page
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null
    setFile(next)
    setPreviewUrl(next ? URL.createObjectURL(next) : null)
    setFileError('')
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setTitleError('')
    setFileError('')
    setError('')

    if (!title.trim()) {
      setTitleError(dict.contribution.title_required)
      titleRef.current?.focus()
      return
    }
    if (!file) {
      setFileError(dict.contribution.file_required)
      fileRef.current?.focus()
      return
    }
    if (file.size > MAX_BYTES) {
      setFileError(dict.contribution.file_too_large)
      fileRef.current?.focus()
      return
    }

    const body = new FormData()
    body.set('title', title.trim())
    if (description.trim()) body.set('description', description.trim())
    body.set('file', file)
    if (canBePremium && isPremium) body.set('isPremium', 'true')

    setPending(true)
    try {
      const res = await fetch('/api/artworks', { method: 'POST', body })
      const data = await res.json().catch(() => null)
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok || !data?.artwork?.id) {
        setError(dict.contribution.publish_error)
        return
      }
      router.push(`/${lang}/artwork/${data.artwork.id}`)
      router.refresh()
    } catch {
      setError(dict.contribution.publish_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      <FormField borderColor="red"
        ref={titleRef}
        label={dict.contribution.title_label}
        type="text"
        name="title"
        maxLength={100}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        error={titleError || undefined}
        required
      />
      <TextAreaField borderColor="red"
        label={dict.contribution.description_label}
        name="description"
        maxLength={1000}
        rows={4}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <FormField borderColor="red"
        // ref={fileRef}
        label={dict.contribution.image_label}
        hint={dict.contribution.image_hint}
        type="file"
        name="file"
        accept="image/png,image/jpeg,image/webp"
		wrapperClassName="w-full"
        onChange={onFile}
        error={fileError || undefined}
        required
		fileButtonLabel={dict.register.choose_file}
		noFileLabel={dict.register.no_file}
      />
      {previewUrl && (
        <Image
          src={previewUrl}
          alt={dict.contribution.preview}
          width={480}
          height={320}
          unoptimized
          className="h-auto max-h-80 w-auto max-w-full rounded-lg border-2 border-red object-contain"
        />
      )}
      {canBePremium && (
        <CheckboxField
          label={dict.contribution.premium}
          checked={isPremium}
          onChange={(event) => setIsPremium(event.target.checked)}
        />
      )}
      <FormError>{error}</FormError>
      <div>
        <Button type="submit" variant="red" className="px-6 py-2" disabled={pending}>
          {pending ? dict.contribution.publishing : dict.contribution.publish}
        </Button>
      </div>
      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {pending ? dict.contribution.publishing : ''}
      </p>
    </form>
  )
}