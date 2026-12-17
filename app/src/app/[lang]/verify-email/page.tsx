'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDictionary } from '@/components/DictionaryProvider';
import { translateApiError } from '@/lib/translate-error';
import ButtonLink from '@/components/ButtonLink';
import Card from '@/components/Card';

// paramètre ?error=... envoyé par /api/users/me/email/confirm -> code traduit dans dict.api_errors
const ERROR_PARAM_CODES: Record<string, string> = {
  missing_token: 'VERIFY_LINK_INVALID',
  invalid_or_expired_token: 'VERIFY_LINK_INVALID',
  user_not_found: 'USER_NOT_FOUND',
  already_used: 'VERIFY_LINK_USED',
  email_taken: 'EMAIL_TAKEN',
};

function VerifyEmailContent() {
  const { lang, dict } = useDictionary();
  const t = dict.verify_email;
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const statusParam = searchParams.get('status');
  const errorParam = searchParams.get('error');
  const emailParam = searchParams.get('email');

  const [state, setState] = useState<'loading' | 'success' | 'error'>(() => {
    if (statusParam === 'success') return 'success';
    if (errorParam) return 'error';
    if (token) return 'loading';
    return 'error';
  });

  const [confirmedEmail, setConfirmedEmail] = useState<string>(emailParam || '');
  // on garde le code de l'erreur (et pas la phrase) : le texte est traduit à l'affichage
  const [errorCode, setErrorCode] = useState<string | undefined>(() =>
    errorParam ? ERROR_PARAM_CODES[errorParam] : undefined
  );
  const [networkError, setNetworkError] = useState(false);

  // If page is directly visited with `token`, process confirmation via API
  useEffect(() => {
    if (token && state === 'loading') {
      fetch(`/api/users/me/email/confirm?token=${encodeURIComponent(token)}`, {
        headers: { Accept: 'application/json' },
      })
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (res.ok) {
            setConfirmedEmail(data.email || '');
            setState('success');
          } else {
            setErrorCode(data.code);
            setState('error');
          }
        })
        .catch(() => {
          setNetworkError(true);
          setState('error');
        });
    }
  }, [token, state]);

  const errorMessage = networkError
    ? t.error_network
    : translateApiError(dict.api_errors, errorCode, t.error_default);

  // titre + texte affichés au-dessus de la carte, selon l'état
  const title =
    state === 'loading' ? t.loading_title : state === 'success' ? t.success_title : t.error_title;
  const message =
    state === 'loading'
      ? t.loading_text
      : state === 'success'
        ? confirmedEmail
          ? t.success_text_with_email.replace('{email}', confirmedEmail)
          : t.success_text
        : errorMessage;

  return (
    // aria-live : un lecteur d'écran annonce le passage de « chargement » à « succès » / « erreur »
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8 md:py-10" aria-live="polite">
      {/* titre en dehors de la carte, comme sur forgot-password et login */}
      <h1 className="text-center text-3xl font-bold text-red">{title}</h1>

      <Card color="red" background="yellow">
        <div className="flex flex-col items-center gap-4 p-6 text-center">
          <StatusIcon state={state} />
          <p className={state === 'error' ? 'font-bold' : ''}>{message}</p>

          {state === 'success' && (
            <ButtonLink className="px-6 py-3" variant="red" href={`/${lang}/profile`}>
              {t.go_profile}
            </ButtonLink>
          )}
          {state === 'error' && (
            <ButtonLink className="px-6 py-3" variant="red" href={`/${lang}/profile`}>
              {t.back_profile}
            </ButtonLink>
          )}
        </div>
      </Card>

      {state === 'success' && (
        <ButtonLink className="self-center px-6 py-3" variant="red" href={`/${lang}/`}>
          {t.home}
        </ButtonLink>
      )}
      {state === 'error' && (
        <ButtonLink className="self-center px-6 py-3" variant="red" href={`/${lang}`}>
          {t.go_login}
        </ButtonLink>
      )}
    </div>
  );
}

/**
 * @brief decorative icon (spinner, check mark or cross) matching the verification state
 * @param state current verification state
 * @return rendered svg icon, hidden from screen readers
 */
function StatusIcon({ state }: { state: 'loading' | 'success' | 'error' }) {
  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-red bg-white text-red">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        {state === 'loading' && (
          <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="12">
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 12 12"
              to="360 12 12"
              dur="1s"
              repeatCount="indefinite"
            />
          </circle>
        )}
        {state === 'success' && <polyline points="20 6 9 17 4 12" />}
        {state === 'error' && (
          <>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </>
        )}
      </svg>
    </div>
  );
}

// texte de chargement traduit (composant séparé car il est affiché pendant le Suspense)
function LoadingFallback() {
  const { dict } = useDictionary();
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 text-center text-red md:py-10">
      <p role="status">{dict.verify_email.loading}</p>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
