import { useEffect, useState } from 'react'
import { readStorage, writeStorage } from './storage'

export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'rw-theme'

function detectInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'dark'
  const saved = readStorage(STORAGE_KEY)
  if (saved === 'dark' || saved === 'light') return saved
  if (window.matchMedia?.('(prefers-color-scheme: light)').matches) return 'light'
  return 'dark'
}

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(detectInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    writeStorage(STORAGE_KEY, theme)
  }, [theme])

  const toggle = () => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))

  return [theme, toggle]
}
