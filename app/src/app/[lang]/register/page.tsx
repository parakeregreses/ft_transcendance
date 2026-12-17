'use client';

import { useRef, useState, FormEvent, ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Card from '@/components/Card';
import Button from '@/components/Button';
import { useDictionary } from '@/components/DictionaryProvider';
import { FormField, FormError } from '@/components/Form';
import { translateApiError } from '@/lib/translate-error';

/**
 * @brief registration page creating a new user account and sending a welcome email
 * @return rendered registration form
 */
export default function RegisterPage() {
  const { lang, dict } = useDictionary();
  const router = useRouter();
  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [avatarError, setAvatarError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // convert selected avatar image file into a base64 data uri
  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    setAvatarError('');
    const file = e.target.files?.[0];
    if (!file) {
      setAvatarDataUrl(null);
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarError(dict.register.error_avatar_size);
      setAvatarDataUrl(null);
      e.target.value = ''; // vide le champ fichier
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAvatarDataUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // submit registration form to backend
  const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setUsernameError('');
    setEmailError('');
    setPasswordError('');
    setConfirmError('');

    if (!username.trim() || !email.trim() || !password) {
      setError(dict.register.error_required);
      return;
    }

    if (password !== confirmPassword) {
      setConfirmError(dict.register.error_mismatch);
      confirmRef.current?.focus(); // place le curseur sur le champ à corriger
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          password,
          ...(avatarDataUrl ? { avatar: avatarDataUrl } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const message = translateApiError(dict.api_errors, data.code, dict.register.error_failed);
        // chaque erreur liée à un champ s'affiche sous ce champ, et le curseur y est placé
        // (le lecteur d'écran lit alors le champ et son erreur) ; les autres restent en haut
        const code: string = typeof data.code === 'string' ? data.code : '';
        if (code.startsWith('USERNAME_')) {
          setUsernameError(message);
          usernameRef.current?.focus();
        } else if (code.startsWith('EMAIL_') || code === 'INVALID_EMAIL') {
          setEmailError(message);
          emailRef.current?.focus();
        } else if (code.startsWith('PASSWORD_')) {
          setPasswordError(message);
          passwordRef.current?.focus();
        } else if (code.startsWith('AVATAR_')) {
          setAvatarError(message);
        } else {
          setError(message);
        }
        setIsLoading(false);
        return;
      }

      window.location.assign(`/${lang}/feed`);
    } catch {
      setError(dict.register.error_network);
      setIsLoading(false);
    }
  };

  // start 42 oauth login flow
  const handleOAuth42 = () => {
    window.location.href = `/api/auth/oauth/42?redirect=/${lang}/feed`;
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8 md:py-10">
      <header className="flex flex-col items-center gap-4 text-red">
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
        <h1 className="text-3xl font-bold">{dict.register.title}</h1>
        <p>{dict.register.info}</p>
      </div>

      <Card color="red" background="yellow">
        <form
          onSubmit={handleRegister}
          className="flex flex-col items-center gap-4 p-4 text-center"
        >

          <FormError>{error}</FormError>

          <FormField
            ref={usernameRef}
            label={dict.register.username}
            name="username"
            type="text"
            autoComplete="username"
            wrapperClassName="w-full"
            error={usernameError}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <FormField
            ref={emailRef}
            label={dict.register.email}
            name="email"
            type="email"
            autoComplete="email"
            wrapperClassName="w-full"
            error={emailError}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <FormField
            ref={passwordRef}
            label={dict.register.password}
            name="password"
            type="password"
            autoComplete="new-password"
            wrapperClassName="w-full"
            error={passwordError}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <FormField
            ref={confirmRef}
            label={dict.register.confirm_password}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            wrapperClassName="w-full"
            error={confirmError}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
			<FormField
			  label={dict.register.avatar}
			  hint={dict.register.avatar_hint}
			  name="avatar"
			  type="file"
			  accept="image/png,image/jpeg,image/webp"
			  wrapperClassName="w-full"
			  error={avatarError}
			  onChange={handleAvatarChange}
			  fileButtonLabel={dict.register.choose_file}
			  noFileLabel={dict.register.no_file}
			/>

          <Button type="submit" className="px-6 py-3" disabled={isLoading}>
            {isLoading ? dict.register.submitting : dict.register.submit}
          </Button>
        </form>
      </Card>

      <div className="flex w-full max-w-md flex-col items-center gap-4 self-center">
        <Button type="button" className="px-6 py-3" onClick={handleOAuth42}>
          {dict.login.login42}
        </Button>
		<Button className="px-6 py-3" onClick={() => router.push(`/${lang}/`)}>
			  {dict.forgot.home}
		</Button>
      </div>
    </div>
  );
}