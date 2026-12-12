// localStorage kann in eingebetteten Seiten fehlen oder Fehler werfen
export const safeStorage = {
  get(k: string): string | null {
    try {
      return window.localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set(k: string, v: string) {
    try {
      window.localStorage.setItem(k, v)
    } catch {
      /* ignorieren */
    }
  },
  /** Entfernt alle Schlüssel mit diesem Präfix (z. B. „stopsnus.“) */
  clearPrefix(prefix: string) {
    try {
      const keys: string[] = []
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i)
        if (k && k.startsWith(prefix)) keys.push(k)
      }
      keys.forEach((k) => window.localStorage.removeItem(k))
    } catch {
      /* ignorieren */
    }
  },
  remove(k: string) {
    try {
      window.localStorage.removeItem(k)
    } catch {
      /* ignorieren */
    }
  },
}
