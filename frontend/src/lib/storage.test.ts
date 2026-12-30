import { afterEach, describe, expect, it, vi } from 'vitest'
import { readStorage, writeStorage } from './storage'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('storage helpers', () => {
  it('return null and do nothing when there is no window', () => {
    expect(readStorage('rw-theme')).toBeNull()
    expect(() => writeStorage('rw-theme', 'dark')).not.toThrow()
  })

  it('swallow errors from blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError')
      },
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    }
    vi.stubGlobal('window', { localStorage: blocked })
    expect(readStorage('rw-theme')).toBeNull()
    expect(() => writeStorage('rw-theme', 'dark')).not.toThrow()
  })

  it('read and write through to localStorage when available', () => {
    const data = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
      },
    })
    writeStorage('rw-locale', 'bn')
    expect(readStorage('rw-locale')).toBe('bn')
  })
})
