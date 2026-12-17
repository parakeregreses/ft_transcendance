'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import Button from '@/components/Button'
import { FormError, FormField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'

type TwoFactorFieldProps = {
  initialEnabled: boolean
}

type SetupResponse = {
  error?: string
  qrCodeUrl?: string
}

type ToggleResponse = {
  error?: string
  enabled?: boolean
}

export default function TwoFactorField({ initialEnabled }: TwoFactorFieldProps) {
  const { lang, dict } = useDictionary()
  const router = useRouter()
  const [enabled, setEnabled] = useState(initialEnabled)
  const [qrCodeUrl, setQrCodeUrl] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'idle' | 'setup' | 'disable'>('idle')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const codeRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  // focus : dans le champ à l'ouverture d'un formulaire, sur le bouton à la fermeture
  useEffect(() => {
    if (mode === 'setup') {
      codeRef.current?.focus()
    } else if (mode === 'disable') {
      passwordRef.current?.focus()
    } else if (returnFocus.current) {
      toggleRef.current?.focus()
      returnFocus.current = false
    }
  }, [mode])

  function cancel() {
    setQrCodeUrl('')
    setCode('')
    setPassword('')
    setError('')
    returnFocus.current = true
    setMode('idle')
  }

  async function startSetup() {
    setPending(true)
    setError('')
    setStatus('')
    try {
      const res = await fetch('/api/auth/2fa/setup', { method: 'POST' })
      const data = (await res.json().catch(() => ({}))) as SetupResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok || !data.qrCodeUrl) {
        setError(dict.settings.setup_error)
        return
      }
      setQrCodeUrl(data.qrCodeUrl)
      setCode('')
      setMode('setup')
    } catch {
      setError(dict.settings.setup_error)
    } finally {
      setPending(false)
    }
  }

  async function enable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/auth/2fa/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = (await res.json().catch(() => ({}))) as ToggleResponse
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok) {
        setError(dict.settings.code_error)
        return
      }
      void data
      setEnabled(true)
      setStatus(dict.settings.two_factor_enabled)
      cancel()
      router.refresh()
    } catch {
      setError(dict.settings.code_error)
    } finally {
      setPending(false)
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const body = /^\d{6}$/.test(password.trim()) ? { code: password.trim() } : { password }
    try {
      const res = await fetch('/api/auth/2fa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.status === 401) {
        router.push(`/${lang}`)
        return
      }
      if (!res.ok) {
        setError(dict.settings.disable_error)
        return
      }
      setEnabled(false)
      setStatus(dict.settings.two_factor_disabled)
      cancel()
      router.refresh()
    } catch {
      setError(dict.settings.disable_error)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {/* justify-between : le bouton part en fin de ligne, aligné avec ceux des autres paramètres */}
      <div className="flex w-full items-center justify-between gap-3">
        <span className="min-w-0">{enabled ? dict.settings.two_factor_on : dict.settings.two_factor_off}</span>
        {mode === 'idle' && (
          <Button
            ref={toggleRef}
            variant="purple"
            className="shrink-0 px-3 py-1"
            onClick={
              enabled
                ? () => {
                    setError('')
                    setStatus('')
                    setMode('disable')
                  }
                : startSetup
            }
            disabled={pending}
          >
            {pending
              ? dict.settings.loading
              : enabled
                ? dict.settings.turn_off
                : dict.settings.turn_on}
          </Button>
        )}
      </div>

      {mode === 'idle' && <FormError>{error}</FormError>}

      {mode === 'setup' && (
        <form className="flex w-full max-w-sm flex-col gap-3" onSubmit={enable} noValidate>
          <p>{dict.settings.scan_qr}</p>
          <Image
            src={qrCodeUrl}
            alt={dict.settings.qr_alt}
            width={160}
            height={160}
            unoptimized
            className="size-40 bg-white"
          />
          <FormField borderColor="purple"
            ref={codeRef}
            label={dict.settings.auth_code}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            disabled={pending}
            required
          />
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="purple" className="px-4 py-1" disabled={pending}>
              {pending ? dict.settings.loading : dict.settings.confirm}
            </Button>
            <Button variant="purple" className="px-4 py-1" onClick={cancel} disabled={pending}>
              {dict.settings.cancel}
            </Button>
          </div>
        </form>
      )}

      {mode === 'disable' && (
        <form className="flex w-full max-w-sm flex-col gap-3" onSubmit={disable} noValidate>
          <p>{dict.settings.disable_prompt}</p>
          <FormField borderColor="purple"
            ref={passwordRef}
            label={dict.settings.password_or_code}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            disabled={pending}
            required
          />
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="purple" className="px-4 py-1" disabled={pending}>
              {pending ? dict.settings.loading : dict.settings.confirm}
            </Button>
            <Button variant="purple" className="px-4 py-1" onClick={cancel} disabled={pending}>
              {dict.settings.cancel}
            </Button>
          </div>
        </form>
      )}

      {/* annoncé par les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}