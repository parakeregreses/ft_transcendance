'use client'

import { createContext, useContext, ReactNode } from 'react'
import type { Dictionary } from '@/lib/dictionaries'

type Value = { lang: string; dict: Dictionary }

const DictionaryContext = createContext<Value | null>(null)

export function DictionaryProvider({
  lang,
  dict,
  children,
}: Value & { children: ReactNode }) {
  return (
    <DictionaryContext.Provider value={{ lang, dict }}>
      {children}
    </DictionaryContext.Provider>
  )
}

export function useDictionary() {
  const ctx = useContext(DictionaryContext)
  if (!ctx) throw new Error('useDictionary must be used inside DictionaryProvider')
  return ctx
}
