'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useDictionary } from '@/components/DictionaryProvider'
import { LOCALES } from '@/lib/i18n'

// Le nom de chaque langue est écrit dans sa propre langue : on ne le traduit pas
const NAMES: Record<string, string> = { en: 'English', fr: 'Français', ur: 'اردو' }

export default function LanguageSwitcher() {
  const { lang, dict } = useDictionary()
  const pathname = usePathname()                    // ex. "/fr/feed"
  const search = useSearchParams().toString()       // ex. "filter=mine"

  // "/fr/feed" -> "/feed" ; "/fr" -> ""
  const rest = pathname.slice(lang.length + 1)
  const hrefFor = (l: string) => `/${l}${rest}${search ? `?${search}` : ''}`

  return (
    <div role="group" aria-label={dict.nav.language}>
      <ul className="flex gap-1">
        {LOCALES.map((l) => (
          <li key={l}>
            <Link
              href={hrefFor(l)}
              prefetch={false}
              lang={l}
              hrefLang={l}
              aria-current={l === lang ? 'true' : undefined}
              className="inline-block px-2 py-1 hover:underline aria-[current=true]:font-bold aria-[current=true]:underline"
            >
              {NAMES[l]}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}