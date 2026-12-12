import { useEffect, useMemo, useState } from 'react'
import { Ring } from '../components/Charts'
import { computeStats } from '../lib/calc'
import { computeGame, fmtDate } from '../lib/goals'
import { buildPlayers, type Player } from '../lib/challenge'
import { dayKey, fmtDuration } from '../lib/date'
import { money, num } from '../lib/format'
import type { Store } from '../lib/store'
import type { UserData } from '../lib/useUserData'
import { MILESTONES } from '../health'

function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

export function Today({ store, data, reload, readOnly, onOpenGoals, users, meId, onOpenChallenge }: { store: Store; data: UserData; reload: () => Promise<void>; readOnly: boolean; onOpenGoals: () => void; users?: UserData[] | null; meId?: string; onOpenChallenge?: () => void }) {
  const now = useNow()
  const p = data.profile
  const s = useMemo(() => computeStats(p, data.events, now), [p, data.events, now])
  const g = useMemo(() => computeGame(p, s, data.events, now), [p, s, data.events, now])
  const [busy, setBusy] = useState(false)
  const [pulse, setPulse] = useState(false)
  const [showBackfill, setShowBackfill] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const target = g.todayTarget
  const quitMode = target === 0
  const lastToday = [...data.events].reverse().find((e) => dayKey(new Date(e.taken_at)) === s.today)
  const sinceH = (s.sinceLastMs ?? 0) / 3600000
  const next = MILESTONES.find((m) => m.hours > sinceH)
  const prev = [...MILESTONES].reverse().find((m) => m.hours <= sinceH)
  const left = target - s.todayCount
  const y = g.yesterday
  const cp = g.currentPhase
  const players = useMemo(() => (users && meId && users.length > 1 ? buildPlayers(users, meId, now) : null), [users, meId, now])
  const xpPct = ((g.xp - g.levelFloor) / (g.levelNext - g.levelFloor)) * 100

  // Empfohlener Abstand: verbleibendes Budget gleichmässig bis 23 Uhr verteilen
  let pacing: string | null = null
  if (!quitMode && left > 0 && !readOnly) {
    const end = new Date(now)
    end.setHours(23, 0, 0, 0)
    const base = Math.max(now.getTime(), lastToday ? new Date(lastToday.taken_at).getTime() : now.getTime())
    if (end.getTime() > base) {
      const nextAt = new Date(base + (end.getTime() - base) / (left + 1))
      if (nextAt.getTime() - now.getTime() > 10 * 60000)
        pacing = `Tipp: Wenn du bis ${nextAt.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} durchhältst, reichen die restlichen ${left} locker bis zum Abend.`
    }
  }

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

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="muted">{now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{readOnly ? p.display_name : p.display_name ? `Hi, ${p.display_name}!` : 'Hi!'}</h1>
        </div>
        <button className="game-chip glass" onClick={onOpenGoals} aria-label="Level und Serie ansehen">
          <span className="chip-streak">🔥 {g.streak}</span>
          <span className="chip-level">
            Lvl {g.level}
            <span className="xpbar mini">
              <i style={{ width: `${xpPct}%` }} />
            </span>
          </span>
        </button>
      </header>

      {y && (
        <div className={`yday glass ${y.hit ? 'good' : 'bad'}`}>
          <span className="yday-icon">{y.hit ? '🎉' : '🌅'}</span>
          <span>
            {y.hit ? (
              <>
                <b>Gestern geschafft:</b> {y.count} von max. {y.target} · +{g.xpYesterday} XP{g.streak > 1 ? ` · Serie ${g.streak} Tage` : ''}
              </>
            ) : (
              <>
                <b>Gestern {y.count} von max. {y.target}.</b> Passiert. Heute ist ein neuer Tag, also ab in die nächste Serie!
              </>
            )}
          </span>
        </div>
      )}

      <div className="ring-wrap">
        {quitMode ? (
          <Ring value={sinceH} max={next ? next.hours : sinceH || 1}>
            <span className="ring-small">ohne Snus seit</span>
            <span className="ring-big">{fmtDuration(s.sinceLastMs ?? 0)}</span>
            {next && <span className="ring-small">nächster Meilenstein: {next.title}</span>}
          </Ring>
        ) : (
          <Ring value={s.todayCount} max={target}>
            <span className="ring-small">heute</span>
            <span className={`ring-big ${left < 0 ? 'over' : ''}`}>{s.todayCount}</span>
            <span className="ring-small">von max. {num(target, target % 1 ? 1 : 0)}</span>
          </Ring>
        )}
      </div>
      {!quitMode && (
        <p className={`budget ${left < 0 ? 'over' : left === 0 ? 'zero' : ''}`}>
          {left > 0 ? `Noch ${num(left, left % 1 ? 1 : 0)} Snus im Tagesbudget` : left === 0 ? 'Budget aufgebraucht. Ab jetzt heisst es: durchbeissen 💪' : `${num(-left, 0)} über dem Ziel. Morgen zeigst du’s allen.`}
        </p>
      )}
      {pacing && <p className="pacing">{pacing}</p>}

      {!readOnly && (
        <div className="actions">
          <button
            className={`btn big primary ${pulse ? 'pulse' : ''}`}
            disabled={busy}
            onClick={() =>
              act(async () => {
                await store.addEvent(new Date().toISOString())
                setPulse(true)
                setTimeout(() => setPulse(false), 600)
              })
            }
          >
            + Snus genommen
          </button>
          <div className="row">
            <button className="btn small" disabled={busy || !lastToday} onClick={() => lastToday && act(() => store.deleteEvent(lastToday.id))}>
              ↶ Letzten entfernen
            </button>
            <button className="btn small" onClick={() => setShowBackfill((v) => !v)}>
              Nachtragen
            </button>
          </div>
          {showBackfill && <Backfill onAdd={(iso) => act(() => store.addEvent(iso))} />}
          {err && <p className="note error">{err}</p>}
        </div>
      )}

      {!readOnly && data.events.length === 0 && (
        <div className="coach glass">
          <span className="ob-ic">＋</span>
          <div>
            <b>So einfach geht’s</b>
            <p>Bei jedem Snus einmal auf „+ Snus genommen“ tippen. Vergessen? „Nachtragen“ rettet dich. Den Rest rechnet die App, du musst nur ehrlich sein.</p>
          </div>
        </div>
      )}

      {!p.goals?.length ? (
        <button className="stage-mini glass" onClick={onOpenGoals}>
          <span>
            <b>Noch kein Stufenplan</b> · vorerst max. {num(target, target % 1 ? 1 : 0)} pro Tag (wie bisher). Jetzt Plan erstellen
          </span>
          <span className="chev">›</span>
        </button>
      ) : cp && (
        <button className="stage-mini glass" onClick={onOpenGoals}>
          <span>
            <b>
              Stufe {cp.index + 1}/{g.phaseStats.length}
            </b>{' '}
            · {cp.plannedDays ? `Tag ${cp.dayNo} von ${cp.plannedDays}` : `seit ${fmtDate(cp.from)}`}
            {g.nextPhase ? ` · ab ${fmtDate(g.nextPhase.from)}: ${g.nextPhase.target === 0 ? 'snusfrei' : `max. ${g.nextPhase.target}`}` : ''}
          </span>
          <span className="chev">›</span>
        </button>
      )}

      {players && onOpenChallenge && <ChallengeTeaser players={players} onOpen={onOpenChallenge} />}

      <div className="tiles">
        <Tile label="Geld gespart" value={money(s.saved, p.currency)} accent={s.saved >= 0 ? 'good' : 'bad'} sub={`seit ${new Date(p.start_date).toLocaleDateString('de-CH')}`} />
        <Tile label="Snus vermieden" value={num(Math.max(0, s.avoided))} sub={`${num(s.totalActual)} genommen`} />
        <Tile label="Seit letztem Snus" value={fmtDuration(s.sinceLastMs ?? 0)} sub={prev ? `✓ ${prev.title}` : 'Meilensteine unter „Fortschritt“'} />
        <Tile label="Nikotin vermieden" value={`${num(s.nicotineAvoidedMg / 1000, 1)} g`} sub="Gehalt laut Dose" />
        <Tile label="Ø letzte 7 Tage" value={s.avg7 === null ? '–' : num(s.avg7, 1)} sub={s.reductionPct === null ? 'ab morgen verfügbar' : `${num(s.reductionPct)} % weniger als vorher`} />
        <Tile label="Hochrechnung / Jahr" value={s.yearlySavingsAtCurrentRate === null ? '–' : money(s.yearlySavingsAtCurrentRate, p.currency)} sub="beim aktuellen 7-Tage-Schnitt" />
      </div>

    </div>
  )
}

function Tile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: 'good' | 'bad' }) {
  return (
    <div className={`tile glass ${accent ?? ''}`}>
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value}</span>
      {sub && <span className="tile-sub">{sub}</span>}
    </div>
  )
}

function Backfill({ onAdd }: { onAdd: (iso: string) => Promise<void> }) {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  const [v, setV] = useState(d.toISOString().slice(0, 16))
  const [count, setCount] = useState(1)
  return (
    <div className="card glass backfill">
      <label>
        Zeitpunkt
        <input type="datetime-local" value={v} onChange={(e) => setV(e.target.value)} />
      </label>
      <label>
        Anzahl
        <input type="number" min={1} max={30} value={count} onChange={(e) => setCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} />
      </label>
      <button
        className="btn"
        onClick={async () => {
          for (let i = 0; i < count; i++) await onAdd(new Date(v).toISOString())
        }}
      >
        Hinzufügen
      </button>
    </div>
  )
}


function ChallengeTeaser({ players, onOpen }: { players: Player[]; onOpen: () => void }) {
  const [a, b] = players
  const me = players.find((p) => p.isMe)
  const lead = a.weekPoints === b.weekPoints ? null : a.weekPoints > b.weekPoints ? a : b
  const diff = Math.abs(a.weekPoints - b.weekPoints)
  const msg = !lead ? 'Gleichstand. Wer blinzelt zuerst?' : lead === me ? `Du führst mit ${diff} ${diff === 1 ? 'Punkt' : 'Punkten'}. Nicht abheben!` : `${lead.name} führt mit ${diff}. Lässt du dir das gefallen?`
  return (
    <button className="teaser glass" onClick={onOpen}>
      <span className="teaser-title">Challenge diese Woche</span>
      <span className="teaser-score">
        <span style={{ color: a.color }}>{a.name}</span>
        <b>
          {a.weekPoints} : {b.weekPoints}
        </b>
        <span style={{ color: b.color }}>{b.name}</span>
      </span>
      <span className="teaser-msg">
        {lead && '👑 '}
        {msg}
      </span>
    </button>
  )
}
