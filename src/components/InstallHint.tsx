import { useEffect, useState } from 'react'
import { safeStorage } from '../lib/safeStorage'

interface BIPEvent extends Event {
  prompt: () => Promise<void>
}

/** Hinweis zur Installation auf dem Startbildschirm (iOS: Anleitung, Android: Installieren-Knopf) */
export function InstallHint() {
  const [bip, setBip] = useState<BIPEvent | null>(null)
  const [dismissed, setDismissed] = useState(() => safeStorage.get('stopsnus.installHint') === 'off')
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault()
      setBip(e as BIPEvent)
    }
    window.addEventListener('beforeinstallprompt', h)
    return () => window.removeEventListener('beforeinstallprompt', h)
  }, [])
  if (standalone || dismissed || (!ios && !bip)) return null
  const close = () => {
    safeStorage.set('stopsnus.installHint', 'off')
    setDismissed(true)
  }
  return (
    <div className="install glass">
      {ios ? (
        <span>
          Als App installieren: unten auf <b>Teilen</b> <span aria-hidden>⎋</span> tippen, dann <b>„Zum Home-Bildschirm“</b>.
        </span>
      ) : (
        <button className="btn primary small" onClick={() => bip?.prompt().then(close)}>
          Als App installieren
        </button>
      )}
      <button className="x" aria-label="Schliessen" onClick={close}>
        ×
      </button>
    </div>
  )
}
