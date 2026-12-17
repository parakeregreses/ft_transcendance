// src/lib/i18n.ts
export const LOCALES = ['fr', 'en', 'ur'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'

export function isLocale(value: string): value is Locale {
    return (LOCALES as readonly string[]).includes(value)
}