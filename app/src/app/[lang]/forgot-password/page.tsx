'use client';

import { useState, FormEvent } from 'react';
import { useDictionary } from '@/components/DictionaryProvider';
import Button from '@/components/Button';
import ButtonLink from '@/components/ButtonLink';
import Card from '@/components/Card';
import { FormError, FormStatus, FormField } from '@/components/Form';
import { translateApiError } from '@/lib/translate-error';

/**
 * @brief forgot password page requesting a password reset email
 * @return rendered forgot password form
 */
export default function ForgotPasswordPage() {
  const { lang, dict } = useDictionary();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // submit email to request password reset link
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!email.trim()) {
      setError(dict.forgot.error_missing_email);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

    const data = await res.json();
	if (!res.ok) {
	  setError(translateApiError(dict.api_errors, data.code, dict.forgot.error_failed));
	  setIsLoading(false);
	  return;
	}
	
	setMessage(dict.forgot.success_default);
	setIsLoading(false);
    } catch {
      setError(dict.forgot.error_network);
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8 md:py-10">
      {/* titre et explication en dehors de la carte */}
      <div className="flex flex-col gap-2 text-center text-red">
        <h1 className="text-3xl font-bold">{dict.forgot.forgot}</h1>
        <p>{dict.forgot.info}</p>
      </div>

      <Card color="red" background="yellow">
        <div className="flex flex-col gap-4 p-4 text-center">

          <form onSubmit={handleSubmit}>
            <FormStatus>{message}</FormStatus>

            <div className="flex flex-col items-center gap-4">
              <FormError>{error}</FormError>

              <FormField
                label={dict.forgot.email}
                name="email"
                type="email"
                autoComplete="email"
                wrapperClassName="w-full"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Button className="px-6 py-3" type="submit" disabled={isLoading}>
                {isLoading ? dict.user.loading : dict.forgot.to_send}
              </Button>
            </div>
          </form>
        </div>
      </Card>

		<ButtonLink className="self-center px-6 py-3" variant="red" href={`/${lang}/`}>
			  {dict.forgot.home}
		</ButtonLink>
    </div>
  );
}