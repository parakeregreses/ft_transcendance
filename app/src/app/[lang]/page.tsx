'use client';

import { useState, useEffect, FormEvent, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Card from '@/components/Card';
import Button from '@/components/Button';
import { useDictionary } from '@/components/DictionaryProvider';
import { FormField, FormError } from '@/components/Form';
import { translateApiError } from '@/lib/translate-error';

function HomeContent() {
  const { lang, dict } = useDictionary();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [tempToken, setTempToken] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const queryTempToken = searchParams.get('tempToken');
    const requires2FA = searchParams.get('requires2FA');
    const oauthError = searchParams.get('error');

    if (requires2FA === 'true' && queryTempToken) {
      setTempToken(queryTempToken);
    }
    if (oauthError) {
      setError(`${dict.login.error_oauth} (${oauthError.replace(/_/g, ' ')})`);
    }
  }, [searchParams, dict]);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError(dict.login.error_missing_credentials);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(translateApiError(dict.api_errors, data.code, dict.login.error_login_failed));
        setIsLoading(false);
        return;
      }

      if (data.requires2FA && data.tempToken) {
        setTempToken(data.tempToken);
        setIsLoading(false);
        return;
      }

      window.location.assign(`/${lang}/feed`);
    } catch {
      setError(dict.login.error_network);
      setIsLoading(false);
    }
  };

  const handleVerify2FA = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!twoFactorCode.trim() || !tempToken) {
      setError(dict.login.error_missing_code);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tempToken, code: twoFactorCode.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(translateApiError(dict.api_errors, data.code, dict.login.error_invalid_code));
        setIsLoading(false);
        return;
      }

      window.location.assign(`/${lang}/feed`);
    } catch {
      setError(dict.login.error_network);
      setIsLoading(false);
    }
  };

  const handleOAuth42 = () => {
    window.location.href = `/api/auth/oauth/42?redirect=/${lang}/feed`;
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8 md:py-10">
      <header className="flex flex-col items-center gap-4 text-red">
        <Card color="red" background="red">
          <h1>
            <Image src="/img/painthub.png" width={200} height={100} alt="Painthub" className="block h-auto p-2" />
          </h1>
        </Card>
        <p className="font-bold">{dict.home.description}</p>
      </header>

      {tempToken ? (
        // étape 2FA
        <Card color="red" background="yellow">
          <form onSubmit={handleVerify2FA} className="flex flex-col gap-4 p-4">
            <h2 className="font-bold">{dict.login.twofa_title}</h2>

            <FormField
              label={dict.login.twofa_label}
              hint={dict.login.twofa_hint}
              name="twoFactorCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              className="text-center tracking-widest"
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value)}
              autoFocus
              required
            />

            <FormError className="font-bold">{error}</FormError>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? dict.login.verifying : dict.login.verify}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setTempToken(null);
                  setTwoFactorCode('');
                  setError('');
                }}
              >
                {dict.login.cancel}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <>
          {/* connexion classique */}
          <Card color="red" background="yellow">
            <form onSubmit={handleLogin} className="flex flex-col items-center gap-4 p-4 text-center">
              <FormField
                label={dict.login.username}
                name="identifier"
                type="text"
                autoComplete="username"
                wrapperClassName="w-full"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
              <FormField
                label={dict.login.password}
                name="password"
                type="password"
                autoComplete="current-password"
                wrapperClassName="w-full"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <FormError className="font-bold">{error}</FormError>

              <Button type="submit" disabled={isLoading} className="block h-auto p-2">
                {isLoading ? dict.login.loggingin : dict.login.login}
              </Button>
            </form>
          </Card>

          {/* OAuth et navigation (inchangés pour l'instant) */}
          <div className="grid w-full max-w-md grid-cols-1 gap-4 self-center md:max-w-3xl md:grid-cols-3 md:gap-10">
            <Button className="px-2 py-2" onClick={handleOAuth42}>{dict.login.login42}</Button>
            <Button className="px-2 py-2" onClick={() => router.push(`/${lang}/forgot-password`)}>
              {dict.login.forgot_password}
            </Button>
            <Button className="px-2 py-2" onClick={() => router.push(`/${lang}/register`)}>
              {dict.login.register}
            </Button>
          </div>

        </>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}