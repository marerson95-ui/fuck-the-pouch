import { useEffect, useMemo, useRef, useState } from 'react'
import { Ring } from '../components/Charts'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { computeStats } from '../lib/calc'
import { computeGame, fmtDate } from '../lib/goals'
import { buildPlayers, type Player } from '../lib/challenge'
import { dayKey, fmtDuration } from '../lib/date'
import { money, num } from '../lib/format'
import { hhmm, nextSnusAt } from '../lib/pacing'
import type { Store } from '../lib/store'
import type { UserData } from '../lib/useUserData'
import type { PouchEvent } from '../types'
import { MILESTONES } from '../health'

function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

const fmtN = (v: number) => num(v, v % 1 ? 1 : 0)

/**
 * Heute: eine Frage (Wo stehe ich?) und eine Handlung (+ Snus).
 * Alles Weitere ist bewusst knapp und führt in die jeweiligen Reiter.
 */
export function Today({ store, data, reload, readOnly, onOpenGoals, users, meId, onOpenChallenge }: { store: Store; data: UserData; reload: () => Promise<void>; readOnly: boolean; onOpenGoals: () => void; users?: UserData[] | null; meId?: string; onOpenChallenge?: () => void }) {
  const now = useNow()
  const p = data.profile
  const s = useMemo(() => computeStats(p, data.events, now), [p, data.events, now])
  const g = useMemo(() => computeGame(p, s, data.events, now), [p, s, data.events, now])
  const [busy, setBusy] = useState(false)
  const [pulse, setPulse] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [toast, setToast] = useState<PouchEvent | null>(null)
  const toastTimer = useRef<number | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const target = g.todayTarget
  const quitMode = target === 0
  const todays = data.events.filter((e) => dayKey(new Date(e.taken_at)) === s.today).sort((a, b) => a.taken_at.localeCompare(b.taken_at))
  const lastToday = todays[todays.length - 1]
  const left = target - s.todayCount
  const sinceH = (s.sinceLastMs ?? 0) / 3600000
  const nextMs = MILESTONES.find((m) => m.hours > sinceH)
  const y = g.yesterday
  const players = useMemo(() => (users && meId && users.length > 1 ? buildPlayers(users, meId, now) : null), [users, meId, now])
  const pace = !readOnly && !quitMode ? nextSnusAt(now, left, lastToday ? new Date(lastToday.taken_at).getTime() : null) : null
  const tone = left < 0 ? 'bad' : left === 0 && !quitMode ? 'warn' : 'brand'
  const hasPlan = g.phaseStats.length > 1 || g.phaseStats.some((x) => x.to !== null)

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  async function act(fn: () => Promise<void>) {
    setBusy(true)
    setErr(null)
    try {
      await fn()
      await reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const add = () =>
    act(async () => {
      const iso = new Date().toISOString()
      const before = new Set(data.events.map((e) => e.id))
      await store.addEvent(iso)
      try {
        navigator.vibrate?.(12)
      } catch {
        /* nicht unterstützt */
      }
      setPulse(true)
      setTimeout(() => setPulse(false), 450)
      // Den neuen Eintrag für „Rückgängig“ merken
      const evs = await store.getEvents(p.id)
      const mine = evs.find((e) => !before.has(e.id))
      if (mine) {
        setToast(mine)
        if (toastTimer.current) clearTimeout(toastTimer.current)
        toastTimer.current = window.setTimeout(() => setToast(null), 5000)
      }
    })

  let status: string
  let statusTone = ''
  if (quitMode) {
    status = s.todayCount === 0 ? 'Heute snusfrei. Stark.' : `${s.todayCount} heute. Morgen neuer Anlauf.`
    statusTone = s.todayCount === 0 ? 'good' : 'bad'
  } else if (left > 0) {
    status = `Noch ${fmtN(left)} übrig`
    statusTone = 'accent'
  } else if (left === 0) {
    status = 'Limit erreicht'
    statusTone = 'warn'
  } else {
    status = `${fmtN(-left)} über dem Limit`
    statusTone = 'bad'
  }

  return (
    <div className="page">
      <header className="top">
        <div>
          <p className="top-date">{now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="title">{p.display_name ? `Hi, ${p.display_name}!` : 'Hi!'}</h1>
        </div>
        <button className={`streak-chip ${g.streak ? '' : 'cold'}`} onClick={onOpenGoals} aria-label={`Serie: ${g.streak} Tage in Folge im Ziel`}>
          <Icon name="flame" size={18} />
          {g.streak}
        </button>
      </header>

      <section className="card hero">
        <div className="ring-wrap">
          {quitMode ? (
            <Ring value={sinceH} max={nextMs ? nextMs.hours : sinceH || 1}>
              <span className="ring-small">ohne Snus seit</span>
              <span className="ring-big small">{fmtDuration(s.sinceLastMs ?? 0)}</span>
              {nextMs && <span className="ring-small">bis: {nextMs.title}</span>}
            </Ring>
          ) : (
            <Ring value={s.todayCount} max={target} tone={tone}>
              <span className={`ring-big ${left < 0 ? 'over' : ''}`}>{s.todayCount}</span>
              <span className="ring-small">von max. {fmtN(target)}</span>
            </Ring>
          )}
        </div>
        <p className={`status ${statusTone}`}>{status}</p>
        <p className="status-sub">
          <button onClick={onOpenGoals}>
            {hasPlan && g.currentPhase
              ? `Stufe ${g.currentPhase.index + 1} von ${g.phaseStats.length}${g.nextPhase ? ` · ab ${fmtDate(g.nextPhase.from)} ${g.nextPhase.target === 0 ? 'snusfrei' : `max. ${g.nextPhase.target}`}` : ''}`
              : 'Tageslimit ohne Enddatum · Stufenplan erstellen'}
          </button>
        </p>

        {!quitMode && todays.length > 0 && <DayStrip events={todays} now={now} limit={target} />}

        {pace && (
          <div className="pace">
            <Icon name="clock" size={22} />
            <div>
              <b>Nächster Snus ab {hhmm(pace)}</b>
              <span>So reichen die restlichen {fmtN(left)} gleichmässig bis zum Abend.</span>
            </div>
          </div>
        )}

        {!readOnly && (
          <>
            <button className={`btn primary big ${pulse ? 'pulse' : ''}`} disabled={busy} onClick={add}>
              <Icon name="plus" size={22} stroke={2.2} />
              Snus genommen
            </button>
            <button className="text-btn" onClick={() => setSheet(true)}>
              Nachtragen oder korrigieren
            </button>
            {err && <p className="note error">{err}</p>}
          </>
        )}
      </section>

      {!readOnly && data.events.length === 0 && (
        <div className="card coach">
          <span className="lr-icon accent">
            <Icon name="info" size={18} />
          </span>
          <div>
            <b>So einfach geht’s</b>
            <p>Bei jedem Snus einmal tippen. Mehr nicht. Vergessen? Über „Nachtragen“ holst du es nach. Ehrlich zählen schlägt schön zählen.</p>
          </div>
        </div>
      )}

      {y && (
        <div className={`card feedback ${y.hit ? 'good' : ''}`}>
          <span className={`lr-icon ${y.hit ? 'good' : 'bad'}`}>
            <Icon name={y.hit ? 'check' : 'calendar'} size={18} />
          </span>
          <div className="lr-main">
            <span className="lr-title">{y.hit ? 'Gestern im Ziel' : 'Gestern über dem Limit'}</span>
            <span className="lr-sub">
              {y.count} von max. {fmtN(y.target)}
              {y.hit ? ` · +${g.xpYesterday} Punkte` : ' · Abhaken, heute zählt.'}
            </span>
          </div>
        </div>
      )}

      {players && onOpenChallenge && <DuelMini players={players} onOpen={onOpenChallenge} />}

      <section className="section">
        <div className="section-head">
          <h2>Seit dem Start</h2>
          <span className="faint small">{fmtDate(p.start_date)}</span>
        </div>
        <div className="card flush">
          <div className="kpis">
            <div className="kpi">
              <span className="kpi-ic money">
                <Icon name="wallet" size={17} />
              </span>
              <span className="kpi-label">Gespart</span>
              <span className={`kpi-value ${s.saved >= 0 ? 'money' : 'bad-t'}`}>{money(s.saved, p.currency)}</span>
            </div>
            <div className="kpi">
              <span className="kpi-ic cyan">
                <Icon name="pouch" size={17} />
              </span>
              <span className="kpi-label">Weniger Snus</span>
              <span className="kpi-value cyan">{num(Math.max(0, s.avoided))}</span>
            </div>
            <div className="kpi">
              <span className="kpi-ic plan">
                <Icon name="trendDown" size={17} />
              </span>
              <span className="kpi-label">Ø 7 Tage</span>
              <span className="kpi-value plan">{s.reductionPct === null ? '–' : `${s.reductionPct >= 0 ? '−' : '+'}${num(Math.abs(s.reductionPct))} %`}</span>
            </div>
          </div>
        </div>
        <p className="hint tight" style={{ margin: '8px 6px 0' }}>
          Verglichen mit deinem Konsum vor dem Start ({fmtN(p.baseline_per_day)} pro Tag).
        </p>
      </section>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Nachtragen oder korrigieren">
        <Backfill
          busy={busy}
          onAdd={async (iso, n) => {
            await act(async () => {
              for (let i = 0; i < n; i++) await store.addEvent(iso)
            })
          }}
        />
        <div className="section-head" style={{ margin: '22px 0 4px' }}>
          <h2 style={{ fontSize: 16 }}>Heute erfasst</h2>
          <span className="faint small">{todays.length}</span>
        </div>
        {todays.length === 0 ? (
          <p className="hint">Noch nichts erfasst.</p>
        ) : (
          <ul className="list entries">
            {[...todays].reverse().map((e) => (
              <li key={e.id} className="list-row">
                <span className="lr-icon">
                  <Icon name="pouch" size={16} />
                </span>
                <span className="lr-main lr-title num">{hhmm(new Date(e.taken_at))} Uhr</span>
                <button className="icon-btn" aria-label="Eintrag löschen" disabled={busy} onClick={() => act(() => store.deleteEvent(e.id))}>
                  <Icon name="x" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>

      {toast && (
        <div className="toast" role="status">
          <Icon name="check" size={18} stroke={2.2} />
          Snus um {hhmm(new Date(toast.taken_at))} erfasst
          <button
            onClick={() => {
              const id = toast.id
              setToast(null)
              void act(() => store.deleteEvent(id))
            }}
          >
            Rückgängig
          </button>
        </div>
      )}
    </div>
  )
}

/** Zeitstrahl des Tages (6–24 Uhr) mit jedem erfassten Snus */
function DayStrip({ events, now, limit }: { events: PouchEvent[]; now: Date; limit: number }) {
  const H0 = 6
  const H1 = 24
  const pos = (d: Date) => Math.max(0, Math.min(100, ((d.getHours() + d.getMinutes() / 60 - H0) / (H1 - H0)) * 100))
  return (
    <div className="daystrip" aria-label={`${events.length} Snus heute`}>
      <div className="ds-line" />
      {[6, 12, 18, 24].map((h) => (
        <span key={h} className="ds-lbl" style={{ left: `${((h - H0) / (H1 - H0)) * 100}%` }}>
          {h}
        </span>
      ))}
      <span className="ds-now" style={{ left: `${pos(now)}%` }} />
      {events.map((e, i) => (
        <span key={e.id} className={`ds-dot ${i >= limit ? 'over' : ''}`} style={{ left: `${pos(new Date(e.taken_at))}%` }} />
      ))}
    </div>
  )
}

function Backfill({ onAdd, busy }: { onAdd: (iso: string, n: number) => Promise<void>; busy: boolean }) {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  const [v, setV] = useState(d.toISOString().slice(0, 16))
  const [count, setCount] = useState(1)
  const [done, setDone] = useState(false)
  return (
    <div>
      <p className="hint">Vergessen zu tippen? Zeitpunkt wählen und hinzufügen.</p>
      <div className="grid2" style={{ marginTop: 12 }}>
        <label>
          Zeitpunkt
          <input type="datetime-local" value={v} max={d.toISOString().slice(0, 16)} onChange={(e) => setV(e.target.value)} />
        </label>
        <label>
          Anzahl
          <input type="number" inputMode="numeric" min={1} max={30} value={count} onChange={(e) => setCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} />
        </label>
      </div>
      <button
        className="btn primary"
        disabled={busy}
        onClick={async () => {
          await onAdd(new Date(v).toISOString(), count)
          setDone(true)
          setTimeout(() => setDone(false), 1800)
        }}
      >
        {done ? (
          <>
            <Icon name="check" size={18} /> Hinzugefügt
          </>
        ) : (
          'Hinzufügen'
        )}
      </button>
    </div>
  )
}

function DuelMini({ players, onOpen }: { players: Player[]; onOpen: () => void }) {
  const [a, b] = players
  const me = players.find((x) => x.isMe)
  const lead = a.weekPoints === b.weekPoints ? null : a.weekPoints > b.weekPoints ? a : b
  const diff = Math.abs(a.weekPoints - b.weekPoints)
  const msg = !lead ? 'Gleichstand. Wer blinzelt zuerst?' : lead === me ? `Du führst mit ${diff} ${diff === 1 ? 'Punkt' : 'Punkten'}.` : `${lead.name} führt mit ${diff}. Zeit für ein Comeback.`
  const tot = a.weekPoints + b.weekPoints
  return (
    <button className="card duel-mini" onClick={onOpen}>
      <div className="dm-row">
        <span className="eyebrow" style={{ margin: 0 }}>
          Challenge diese Woche
        </span>
        <Icon name="chevronRight" size={18} className="lr-chev" />
      </div>
      <div className="dm-row" style={{ marginTop: 8 }}>
        <span className="dm-name">
          <i className="dot" style={{ background: a.color }} />
          {a.name}
        </span>
        <span className="dm-score">
          {a.weekPoints} <span className="faint">:</span> {b.weekPoints}
        </span>
        <span className="dm-name">
          {b.name}
          <i className="dot" style={{ background: b.color }} />
        </span>
      </div>
      <div className="splitbar">
        <i style={{ width: `${tot ? (a.weekPoints / tot) * 100 : 50}%`, background: a.color }} />
        <i style={{ flex: 1, background: b.color }} />
      </div>
      <p className="dm-msg">{msg}</p>
    </button>
  )
}
