// localStorage can be missing (SSR, tests) or throw (blocked storage, some private
// modes, quota). Preferences are optional, so failures fall back silently.

export function readStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined') return null
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore: the preference just will not persist.
  }
}
