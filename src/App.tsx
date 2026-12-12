import appIcon from './assets/app-icon.svg?raw'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createStore } from './lib/store'
import { useAllUsers, useUserData } from './lib/useUserData'
import { Auth } from './screens/Auth'
import { Today } from './screens/Today'
import { Progress } from './screens/Progress'
import { Challenge } from './screens/Challenge'
import { Settings } from './screens/Settings'
import { Onboarding } from './screens/Onboarding'
import { InstallHint } from './components/InstallHint'
import { safeStorage } from './lib/safeStorage'
import { Goals } from './screens/Goals'
import { Celebrate } from './components/Celebrate'
import { AdminSheet } from './components/AdminSheet'
import { computeStats } from './lib/calc'
import { computeGame } from './lib/goals'

type Tab = 'today' | 'challenge' | 'goals' | 'progress' | 'profile'

const ICONS: Record<Tab, string> = {
  today: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2',
  challenge: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v1a3 3 0 0 1-3 3M7 5H4v1a3 3 0 0 0 3 3',
  goals: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0',
}
const LABELS: Record<Tab, string> = { today: 'Heute', challenge: 'Challenge', goals: 'Ziele', progress: 'Fortschritt', profile: 'Profil' }
const TABS: Tab[] = ['today', 'challenge', 'goals', 'progress', 'profile']

export default function App() {
  const store = useMemo(() => createStore(), [])
  const [userId, setUserId] = useState<string | null | undefined>(undefined)
  const [tab, setTab] = useState<Tab>('today')
  const [onboarded, setOnboarded] = useState(false)
  const [admin, setAdmin] = useState(false)
  const holdTimer = useRef<number | null>(null)
  const held = useRef(false)
  // Versteckte Verwaltung: 3 Sekunden auf „Profil“ drücken
  const startHold = (t: Tab) => {
    if (t !== 'profile') return
    held.current = false
    holdTimer.current = window.setTimeout(() => {
      held.current = true
      holdTimer.current = null
      try {
        navigator.vibrate?.(40)
      } catch {
        /* nicht unterstützt */
      }
      setAdmin(true)
    }, 3000)
  }
  const endHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current)
    holdTimer.current = null
  }

  useEffect(() => {
    const refresh = () => store.currentUserId().then(setUserId)
    void refresh()
    return store.onAuthChange(refresh)
  }, [store])

  const me = useUserData(store, userId ?? null)
  // Alle Nutzer für die Challenge; neu laden bei eigenen Änderungen und beim Öffnen von Heute/Challenge
  const refreshKey = `${tab === 'today' || tab === 'challenge' ? tab : 'x'}-${me.data?.events.length ?? 0}-${me.data?.profile.target_per_day ?? ''}-${JSON.stringify(me.data?.profile.goals ?? [])}`
  const users = useAllUsers(store, userId ?? null, refreshKey)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  useEffect(() => {
    if (userId) setOnboarded(safeStorage.get(`stopsnus.onboarded.${userId}`) === '1')
  }, [userId])

  const myGame = useMemo(() => {
    if (!me.data) return null
    const st = computeStats(me.data.profile, me.data.events)
    return computeGame(me.data.profile, st, me.data.events)
  }, [me.data])

  const signOut = async () => {
    await store.signOut()
    setTab('today')
    setUserId(null)
  }

  if (userId === undefined) return <Splash />
  if (!userId && store.mode === 'artifact')
    return <ErrorView msg="Hoppla, wir erkennen dich nicht. Melde dich bei claude.ai an und öffne die Seite nochmal." onRetry={() => window.location.reload()} />
  if (!userId) return <Auth store={store} />
  if (me.error) return <ErrorView msg={me.error} onRetry={me.reload} onSignOut={store.mode === 'artifact' ? undefined : signOut} cloud={store.mode === 'cloud'} />
  if (!me.data) return <Splash />

  const profile = me.data.profile
  if (store.mode === 'cloud' && !profile.approved && !profile.is_admin)
    return (
      <div className="app">
        <div className="bg-orbs" aria-hidden />
        <div className="ob ob-welcome waiting">
          <span className="ob-icon auth-icon" aria-hidden dangerouslySetInnerHTML={{ __html: appIcon }} />
          <h1 className="ob-title ob-title-one">
            Fast <span className="grad-text">drin.</span>
          </h1>
          <p className="ob-lead">
            Dein Konto ist erstellt, muss aber noch freigeschaltet werden. Sag Märci Bescheid. Sobald du freigeschaltet bist, tippst du unten auf „Nochmal prüfen“.
          </p>
          <button className="btn primary" onClick={() => void me.reload()}>Nochmal prüfen</button>
          <button className="btn ghost" onClick={() => void signOut()}>Abmelden</button>
        </div>
      </div>
    )
  const isOnboarded = store.mode === 'demo' ? onboarded || !!profile.onboarded : !!profile.onboarded
  if (!isOnboarded)
    return (
      <div className="app">
        <div className="bg-orbs" aria-hidden />
        <Onboarding
          profile={profile}
          onFinish={async (p) => {
            await store.updateProfile(p)
            safeStorage.set(`stopsnus.onboarded.${userId}`, '1')
            setOnboarded(true)
            setTab('today')
            await me.reload()
          }}
        />
      </div>
    )

  let body: React.ReactNode
  if (tab === 'today') body = <Today store={store} data={me.data} reload={me.reload} readOnly={false} onOpenGoals={() => setTab('goals')} users={users} meId={userId} onOpenChallenge={() => setTab('challenge')} />
  else if (tab === 'challenge') body = <Challenge users={users} meId={userId} />
  else if (tab === 'goals') body = <Goals store={store} data={me.data} reload={me.reload} readOnly={false} />
  else if (tab === 'progress') body = <Progress data={me.data} />
  else body = <Settings store={store} data={me.data} reload={me.reload} onSignOut={signOut} />

  return (
    <div className="app">
      <div className="bg-orbs" aria-hidden />
      {store.mode === 'demo' && <div className="demo-banner">Demo-Modus · Daten nur auf diesem Gerät</div>}
      <main key={tab} className="fade-in">
        {body}
      </main>
      <InstallHint />
      {myGame && !admin && <Celebrate userId={userId} game={myGame} />}
      {admin && (
        <AdminSheet
          store={store}
          users={users ?? []}
          onClose={() => setAdmin(false)}
          onDone={() => {
            safeStorage.clearPrefix('stopsnus.')
            window.location.reload()
          }}
        />
      )}
      <nav className="tabbar glass">
        {TABS.map((t) => (
          <button
            key={t}
            className={tab === t ? 'on' : ''}
            onClick={() => {
              if (held.current) {
                held.current = false
                return
              }
              setTab(t)
            }}
            onPointerDown={() => startHold(t)}
            onPointerUp={endHold}
            onPointerLeave={endHold}
            onPointerCancel={endHold}
            onContextMenu={(e) => t === 'profile' && e.preventDefault()}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={ICONS[t]} />
            </svg>
            <span>{LABELS[t]}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

function Splash({ inline }: { inline?: boolean }) {
  return (
    <div className={inline ? 'splash inline' : 'splash'}>
      <div className="loader" />
    </div>
  )
}

function ErrorView({ msg, onRetry, onSignOut, cloud }: { msg: string; onRetry: () => void; onSignOut?: () => void; cloud?: boolean }) {
  return (
    <div className="page narrow">
      <h1>Verbindungsproblem</h1>
      <div className="card glass">
        <p>{msg}</p>
        {cloud && <p className="hint">Tipp: Kostenlose Supabase-Projekte pausieren nach rund 7 Tagen ohne Nutzung. Dann im Supabase-Dashboard „Resume project“ klicken.</p>}
        <button className="btn primary" onClick={onRetry}>Erneut versuchen</button>
        {onSignOut && <button className="btn ghost" onClick={onSignOut}>Abmelden</button>}
      </div>
    </div>
  )
}
