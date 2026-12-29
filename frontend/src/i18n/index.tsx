import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { en } from './locales/en'
import type { Translation, TranslationKey } from './locales/en'
import { bn } from './locales/bn'
import { es } from './locales/es'
import { interpolate } from './interpolate'
import { readStorage, writeStorage } from '../lib/storage'

export type { Translation, TranslationKey }

export type Locale = 'en' | 'bn' | 'es'

const MESSAGES: Record<Locale, Translation> = { en, bn, es }

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  bn: 'বাংলা',
  es: 'Español',
}

const STORAGE_KEY = 'rw-locale'

export function isLocale(value: string | null): value is Locale {
  // Object.hasOwn: `in` would also accept inherited keys such as "toString".
  return value !== null && Object.hasOwn(MESSAGES, value)
}

function detectInitialLocale(): Locale {
  const saved = readStorage(STORAGE_KEY)
  return isLocale(saved) ? saved : 'en'
}

interface I18nValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale)

  useEffect(() => {
    writeStorage(STORAGE_KEY, locale)
    document.documentElement.lang = locale
  }, [locale])

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      setLocale: setLocaleState,
      t: (key, vars) => interpolate(MESSAGES[locale][key], vars),
    }),
    [locale],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider')
  }
  return ctx
}
