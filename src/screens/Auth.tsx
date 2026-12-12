import { useState } from 'react'
import type { Store } from '../lib/store'
import appIcon from '../assets/app-icon.svg?raw'

export function Auth({ store }: { store: Store }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const demo = store.mode === 'demo'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      if (demo) await store.signUp('', '', name || 'Demo')
      else if (mode === 'login') await store.signIn(email.trim(), pw)
      else {
        const r = await store.signUp(email.trim(), pw, name.trim())
        if (r.needsConfirmation) setMsg('Fast geschafft: Bestätige den Link in der E-Mail und melde dich danach hier an.')
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="brand">
        <span className="ob-icon auth-icon" aria-hidden dangerouslySetInnerHTML={{ __html: appIcon }} />
        <h1 className="ob-title-one">
          Fuck the <span className="grad-text">Pouch.</span>
        </h1>
        <p className="muted">Melde dich an. Dein Snus wartet schon nervös.</p>
      </div>
      <form className="card glass" onSubmit={submit}>
        {demo ? (
          <>
            <p className="pill warn">Demo-Modus · Daten bleiben nur auf diesem Gerät</p>
            <label>
              Dein Name
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Märci oder Ili" />
            </label>
          </>
        ) : (
          <>
            <div className="seg">
              <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>
                Anmelden
              </button>
              <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>
                Konto erstellen
              </button>
            </div>
            {mode === 'signup' && (
              <label>
                Name
                <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="given-name" placeholder="z. B. Märci oder Ili" />
              </label>
            )}
            <label>
              E-Mail
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label>
              Passwort
              <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            </label>
          </>
        )}
        {msg && <p className="note">{msg}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Bitte warten …' : demo ? 'Demo starten' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
        </button>
      </form>
    </div>
  )
}
