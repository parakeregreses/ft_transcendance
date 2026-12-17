'use client';

import { useState, FormEvent, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Card from '@/components/Card';
import Button from '@/components/Button';
import { useDictionary } from '@/components/DictionaryProvider';
import { FormField, FormError, FormStatus } from '@/components/Form';
import { translateApiError } from '@/lib/translate-error';

/**
 * @brief inner form component reading the reset token from query parameters
 * @return rendered reset password form
 */
function ResetPasswordForm() {
	const { lang, dict } = useDictionary();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // submit new password with reset token
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!token) {
      setError(dict.api_errors.RESET_LINK_INVALID);
      return;
    }

    if (!newPassword || !confirmPassword) {
      setError(dict.reset.error_missing);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(dict.reset.error_mismatch);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(translateApiError(dict.api_errors, data.code, dict.reset.error_failed));
        setIsLoading(false);
        return;
      }

      setMessage(dict.reset.success);
      setNewPassword('');
      setConfirmPassword('');
      setIsLoading(false);
    } catch {
      setError(dict.reset.error_network);
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8 md:py-10">
      <header className="flex flex-col items-start gap-4 text-red">
        <Card color="red" background="red">
          <Image
            src="/img/painthub.png"
            width={200}
            height={100}
            alt="Painthub"
            className="block h-auto p-2"
          />
        </Card>
      </header>

      {/* titre et explication en dehors de la carte */}
      <div className="flex flex-col gap-2 text-center text-red">
        <h1 className="text-3xl font-bold">{dict.reset.title}</h1>
        <p>{dict.reset.info}</p>
      </div>

      <Card color="red" background="yellow">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col items-center gap-4 p-4 text-center"
        >

          <FormError>{error}</FormError>
          <FormStatus>{message}</FormStatus>

          <FormField
            label={dict.reset.new_password}
            name="newPassword"
            type="password"
            autoComplete="new-password"
            wrapperClassName="w-full"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <FormField
            label={dict.reset.confirm_password}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            wrapperClassName="w-full"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            className="px-6 py-3"
            disabled={isLoading || !token}
          >
            {isLoading ? dict.reset.submitting : dict.reset.submit}
          </Button>
        </form>
      </Card>

      <div className="flex w-full max-w-md flex-col items-center gap-4 self-center">
        <Button
          type="button"
          className="px-6 py-3"
          onClick={() => router.push(`/${lang}/`)}
        >
          {dict.reset.back_to_login}
        </Button>
      </div>
    </div>
  );
}

/**
 * @brief reset password page wrapped in suspense for search params access
 * @return rendered reset password page
 */
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}

