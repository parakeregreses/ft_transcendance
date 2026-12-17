const dictionaries = {
  fr: () => import('@/app/[lang]/dictionaries/fr.json').then((m) => m.default),
  en: () => import('@/app/[lang]/dictionaries/en.json').then((m) => m.default),
  ur: () => import('@/app/[lang]/dictionaries/ur.json').then((m) => m.default),
}

export type Locale = keyof typeof dictionaries

export function hasLocale(lang: string): lang is Locale {
  return lang in dictionaries
}

export async function getDictionary(lang: Locale) {
  return dictionaries[lang]()
}

export type Dictionary = Awaited<ReturnType<typeof getDictionary>>
