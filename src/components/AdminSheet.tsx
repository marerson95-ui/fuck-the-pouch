import { useEffect, useState } from 'react'
import type { Store } from '../lib/store'
import type { Profile } from '../types'

const WORD = 'ZURÜCKSETZEN'

/** Verstecktes Verwaltungsmenü (3 s auf „Profil“ drücken). */
export function AdminSheet({ store, users, onClose, onDone }: { store: Store; users: { profile: Profile; events: unknown[] }[]; onClose: () => void; onDone: () => void }) {
  const [owner, setOwner] = useState<boolean | null>(null)
  const [scope, setScope] = useState<'all' | 'me'>('all')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    store
      .isOwner()
      .then((o) => {
        if (!alive) return
        setOwner(o)
        if (!o) setScope('me')
      })
      .catch(() => alive && setOwner(false))
    return () => {
      alive = false
    }
  }, [store])

  const run = async () => {
    setBusy(true)
    setErr(null)
    try {
      if (scope === 'all') await store.resetAll((d, t) => setProgress([d, t]))
      else await store.resetMine()
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  const totalEvents = users.reduce((n, u) => n + u.events.length, 0)

  return (
    <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="admin-title" onClick={() => !busy && onClose()}>
      <div className="celebrate-card glass admin-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="admin-tag">Verwaltung</div>
        <h2 id="admin-title">App zurücksetzen</h2>
        {owner === null ? (
          <p className="muted">Berechtigung wird geprüft …</p>
        ) : (
          <>
            <div className="seg admin-seg">
              <button className={scope === 'all' ? 'on' : ''} disabled={!owner || busy} onClick={() => setScope('all')}>
                Gesamte App
              </button>
              <button className={scope === 'me' ? 'on' : ''} disabled={busy} onClick={() => setScope('me')}>
                Nur meine Daten
              </button>
            </div>
            {scope === 'all' ? (
              <p className="muted small">
                Löscht endgültig die Profile, Stufenpläne und alle Snus-Einträge <b>aller Nutzer</b>
                {users.length > 0 && (
                  <>
                    {' '}
                    ({users.map((u) => u.profile.display_name || 'ohne Namen').join(', ')}; {totalEvents} Einträge)
                  </>
                )}
                . Danach starten alle wieder bei der Einrichtung.
              </p>
            ) : (
              <p className="muted small">Löscht endgültig dein Profil, deinen Stufenplan und alle deine Snus-Einträge. Die Daten der anderen Person bleiben erhalten.</p>
            )}
            {!owner && <p className="tiny muted">Die gesamte App kann nur der Besitzer der App zurücksetzen. Netter Versuch. 😉</p>}
            <label className="admin-confirm">
              <span className="tiny muted">Zur Bestätigung „{WORD}“ eintippen</span>
              <input value={confirm} disabled={busy} onChange={(e) => setConfirm(e.target.value.toUpperCase())} placeholder={WORD} autoCapitalize="characters" autoComplete="off" />
            </label>
            {progress && busy && (
              <div className="admin-progress" aria-live="polite">
                <div className="bar">
                  <i style={{ width: `${progress[1] ? (progress[0] / progress[1]) * 100 : 0}%` }} />
                </div>
                <span className="tiny muted">
                  {progress[0]} von {progress[1]} gelöscht
                </span>
              </div>
            )}
            {err && <p className="note error">{err}</p>}
            <button className="btn danger" disabled={confirm !== WORD || busy} onClick={run}>
              {busy ? 'Wird zurückgesetzt …' : scope === 'all' ? 'Gesamte App endgültig zurücksetzen' : 'Meine Daten endgültig löschen'}
            </button>
            <button className="btn ghost" disabled={busy} onClick={onClose}>
              Abbrechen
            </button>
          </>
        )}
      </div>
    </div>
  )
}
