import { useMemo, useState } from 'react'
import { PlanWizard, Stepper } from '../components/PlanWizard'
import { computeStats } from '../lib/calc'
import { WEEKDAYS, addDays, dayKey, parseDay } from '../lib/date'
import { MEDAL_LABEL, MEDAL_XP, computeGame, fmtDate, getPhases, medalFor, mergePlan, type PhaseStat } from '../lib/goals'
import { num } from '../lib/format'
import type { Store } from '../lib/store'
import type { UserData } from '../lib/useUserData'
import type { GoalPhase } from '../types'

const MEDAL_ICON = { gold: '🥇', silver: '🥈', bronze: '🥉' } as const
const limitText = (t: number) => (t === 0 ? 'snusfrei' : `max. ${num(t, t % 1 ? 1 : 0)}`)

/**
 * Ziele – Aufbau nach Wichtigkeit:
 * 1. Heute (das Einzige, worauf es jetzt ankommt)  2. Dein Weg (Stufen + Medaillen)
 * 3. Kalender  4. Level, Serie, Abzeichen  5. Regeln
 */
export function Goals({ store, data, reload, readOnly }: { store: Store; data: UserData; reload: () => Promise<void>; readOnly: boolean }) {
  const p = data.profile
  const s = useMemo(() => computeStats(p, data.events), [p, data.events])
  const g = useMemo(() => computeGame(p, s, data.events), [p, s, data.events])
  const [mode, setMode] = useState<'none' | 'wizard' | 'change'>('none')
  const [showAllBadges, setShowAllBadges] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function saveGoals(goals: GoalPhase[]) {
    try {
      const cur = goals.filter((x) => x.from <= s.today).pop() ?? goals[0]
      await store.updateProfile({ ...p, goals, target_per_day: cur?.target ?? p.target_per_day })
      setMode('none')
      await reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  const cp = g.currentPhase
  const hasPlan = g.phaseStats.length > 1 || g.phaseStats.some((x) => x.to !== null)
  const target = g.todayTarget
  const count = s.todayCount
  const left = target - count
  const over = count > target
  const pct = target > 0 ? Math.min(100, (count / target) * 100) : count > 0 ? 100 : 0

  const unlocked = g.badges.filter((b) => b.done)
  const locked = g.badges.filter((b) => !b.done).sort((a, b) => b.progress - a.progress)
  const shownBadges = showAllBadges ? [...unlocked, ...locked] : [...locked.slice(0, 3), ...unlocked.slice(-3).reverse()]
  const xpInLevel = g.xp - g.levelFloor
  const xpSpan = g.levelNext - g.levelFloor
  const runningMedal = cp && cp.to ? medalFor(cp.rate) : null

  return (
    <div className="page">
      <h1>Ziele</h1>

      {/* 1 · Heute */}
      <section className={`card glass goal-today ${over ? 'is-over' : ''}`}>
        <span className="eyebrow">Dein Ziel heute</span>
        <div className="gt-main">
          <b className="gt-count">{count}</b>
          <span className="gt-of">{target === 0 ? 'Ziel: snusfrei' : `von max. ${num(target, target % 1 ? 1 : 0)}`}</span>
        </div>
        <div className={`bar big ${over ? 'bar-over' : ''}`}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <p className="gt-status">
          {over
            ? `${num(count - target)} über dem Ziel. Morgen ist ein neuer Tag, die Serie wartet.`
            : target === 0
              ? 'Bisher snusfrei. Stark!'
              : left === 0
                ? 'Limit erreicht. Ab jetzt heisst es: durchbeissen 💪'
                : `Noch ${num(left, left % 1 ? 1 : 0)} übrig, um im Ziel zu bleiben.`}
        </p>
        {cp && (
          <p className="gt-phase muted small">
            {hasPlan ? (
              <>
                Stufe {cp.index + 1} von {g.phaseStats.length}
                {cp.plannedDays && cp.dayNo ? ` · Tag ${cp.dayNo} von ${cp.plannedDays}` : ''}
                {g.nextPhase ? ` · ab ${fmtDate(g.nextPhase.from)}: ${limitText(g.nextPhase.target)}` : ' · letzte Stufe'}
              </>
            ) : (
              <>Gilt seit {fmtDate(cp.from)}, bis du es änderst.</>
            )}
          </p>
        )}
        {!readOnly && mode === 'none' && (
          <div className="row">
            <button className="btn small" onClick={() => setMode('change')}>
              Ziel ändern
            </button>
            <button className="btn small" onClick={() => setMode('wizard')}>
              {hasPlan ? 'Plan anpassen' : 'Stufenplan erstellen'}
            </button>
          </div>
        )}
        {err && <p className="note error">{err}</p>}
      </section>

      {mode === 'change' && (
        <ChangeGoal
          current={target}
          hasFuture={!!g.nextPhase}
          onSave={(from, t) => saveGoals(mergePlan(getPhases(p), from, [{ from, target: t }]))}
          onCancel={() => setMode('none')}
        />
      )}
      {mode === 'wizard' && <PlanWizard profile={p} avg7={s.avg7} title={hasPlan ? 'Plan anpassen' : 'Stufenplan erstellen'} onSave={saveGoals} onCancel={() => setMode('none')} />}

      {/* 2 · Dein Weg */}
      <section className="card glass">
        <div className="card-head">
          <h3>Dein Weg</h3>
          {g.hitRate7 !== null && <span className="pill">Letzte 7 Tage: {Math.round(g.hitRate7 * 100)} % im Ziel</span>}
        </div>
        <ol className="stages">
          {g.phaseStats.map((ph) => (
            <StageRow key={ph.from} ph={ph} canDelete={!readOnly && ph.status === 'future'} onDelete={() => saveGoals(getPhases(p).filter((x) => x.from !== ph.from))} />
          ))}
        </ol>
        <p className="hint">
          {hasPlan
            ? `${cp?.to && cp.closedDays ? (runningMedal ? `Aktuell auf ${MEDAL_ICON[runningMedal]} ${MEDAL_LABEL[runningMedal]}-Kurs. ` : 'Noch keine Medaille in Reichweite, die Stufe läuft aber noch. ') : ''}Am Ende jeder Stufe gibt’s eine Medaille: 🥇 ab 90 %, 🥈 ab 75 %, 🥉 ab 50 % der Tage im Ziel.`
            : 'Dein Ziel hat kein Enddatum. Mit einem Stufenplan sinkt dein Limit Woche für Woche, und für jede Stufe gibt’s eine Medaille.'}
        </p>
      </section>

      {/* 3 · Kalender */}
      <section className="card glass">
        <h3>Kalender</h3>
        <Calendar results={g.results} today={s.today} todayCount={count} todayTarget={target} start={p.start_date} />
        <div className="legend">
          <span>
            <i className="sw-hit" /> im Ziel
          </span>
          <span>
            <i className="sw-miss" /> über Ziel
          </span>
          <span>
            <i className="sw-today" /> heute
          </span>
        </div>
        <p className="hint tight">Die Zahl zeigt, wie viele Snus es an dem Tag waren.</p>
      </section>

      {/* 4 · Level & Abzeichen */}
      <section className="card glass level-card">
        <div className="level-badge">
          <span>Level</span>
          <b>{g.level}</b>
        </div>
        <div className="level-info">
          <b>{g.levelName}</b>
          <div className="xpbar">
            <i style={{ width: `${(xpInLevel / xpSpan) * 100}%` }} />
          </div>
          <span className="muted tiny">
            {num(g.xp)} Punkte · noch {num(g.levelNext - g.xp)} bis Level {g.level + 1}
          </span>
        </div>
        <div className="streak-box">
          <span className="flame">🔥</span>
          <b>{g.streak}</b>
          <span className="tiny muted">{g.streak === 1 ? 'Tag' : 'Tage'} in Folge</span>
          <span className="tiny muted">Rekord {g.bestStreak}</span>
        </div>
      </section>

      <section className="card glass">
        <div className="card-head">
          <h3>Abzeichen</h3>
          <span className="pill">
            {unlocked.length} / {g.badges.length}
          </span>
        </div>
        {!showAllBadges && <p className="hint tight">Als Nächstes in Reichweite{unlocked.length ? ' und zuletzt geholt' : ''}:</p>}
        <div className="badges">
          {shownBadges.map((b) => (
            <div key={b.id} className={`badge ${b.done ? 'done' : ''}`} title={b.desc}>
              <span className="badge-icon">{b.icon}</span>
              <b>{b.title}</b>
              <span className="tiny muted">{b.desc}</span>
              {!b.done && (
                <>
                  <div className="bar">
                    <i style={{ width: `${b.progress * 100}%` }} />
                  </div>
                  <span className="tiny muted">{b.progressLabel}</span>
                </>
              )}
            </div>
          ))}
        </div>
        <button className="btn ghost small" onClick={() => setShowAllBadges(!showAllBadges)}>
          {showAllBadges ? 'Weniger anzeigen' : `Alle ${g.badges.length} Abzeichen anzeigen`}
        </button>
      </section>

      {/* 5 · Regeln */}
      <details className="card glass rules">
        <summary>So funktionieren Punkte und Medaillen</summary>
        <ul className="list">
          <li>Ein Tag zählt als „im Ziel“, wenn du höchstens so viele Snus nimmst wie dein Limit.</li>
          <li>+10 Punkte für jeden Tag im Ziel</li>
          <li>+2 Punkte je Snus unter dem Limit (max. +10 pro Tag)</li>
          <li>+5 Punkte für einen ganz snusfreien Tag</li>
          <li>Serie: +1 Punkt pro Tag in Folge im Ziel (max. +10 pro Tag)</li>
          <li>
            Stufe beendet: 🥇 Gold ab 90 % (+{MEDAL_XP.gold}), 🥈 Silber ab 75 % (+{MEDAL_XP.silver}), 🥉 Bronze ab 50 % der Tage im Ziel (+{MEDAL_XP.bronze})
          </li>
        </ul>
        <p className="hint">Gewertet werden abgeschlossene Tage. Der heutige Tag zählt ab Mitternacht.</p>
      </details>
    </div>
  )
}

function StageRow({ ph, canDelete, onDelete }: { ph: PhaseStat; canDelete: boolean; onDelete: () => void }) {
  const range = ph.to ? `${fmtDate(ph.from)} – ${fmtDate(ph.to)}` : `seit ${fmtDate(ph.from)}`
  const rate = ph.rate !== null ? Math.round(ph.rate * 100) : null
  return (
    <li className={`stage ${ph.status}`}>
      <span className="stage-dot">{ph.status === 'past' ? (ph.medal ? MEDAL_ICON[ph.medal] : '·') : ph.status === 'current' ? '▶' : ph.index + 1}</span>
      <div className="stage-body">
        <div className="stage-head">
          <b>{ph.target === 0 ? 'Snusfrei' : `Max. ${num(ph.target, ph.target % 1 ? 1 : 0)} pro Tag`}</b>
          <span className="tiny muted">{ph.status === 'future' ? `ab ${fmtDate(ph.from)}` : range}</span>
        </div>
        <span className="tiny muted">
          {ph.status === 'future'
            ? 'geplant'
            : ph.closedDays
              ? `${ph.hits} von ${ph.closedDays} ${ph.closedDays === 1 ? 'Tag' : 'Tagen'} im Ziel (${rate} %) · Ø ${num(ph.avg ?? 0, 1)} pro Tag${ph.medal ? ` · ${MEDAL_LABEL[ph.medal]}` : ph.status === 'past' ? ' · keine Medaille' : ''}`
              : ph.status === 'current'
                ? 'läuft seit heute'
                : 'keine abgeschlossenen Tage'}
        </span>
      </div>
      {canDelete && (
        <button className="x-btn" aria-label="Stufe entfernen" onClick={onDelete}>
          ×
        </button>
      )}
    </li>
  )
}

function ChangeGoal({ current, hasFuture, onSave, onCancel }: { current: number; hasFuture: boolean; onSave: (from: string, target: number) => Promise<void>; onCancel: () => void }) {
  const today = dayKey(new Date())
  const [target, setTarget] = useState(Math.max(0, current - 1))
  const [when, setWhen] = useState<'tomorrow' | 'today'>('tomorrow')
  const [busy, setBusy] = useState(false)
  const from = when === 'today' ? today : addDays(today, 1)
  return (
    <div className="card glass wizard">
      <h3>Ziel ändern</h3>
      <div className="wz-row">
        <span className="wz-label">Neues Limit</span>
        <Stepper value={target} onChange={(v) => setTarget(Math.max(0, v))} suffix={target === 0 ? 'snusfrei' : 'pro Tag'} />
      </div>
      <div className="field">
        <span>Gilt ab</span>
        <div className="seg">
          <button type="button" className={when === 'tomorrow' ? 'on' : ''} onClick={() => setWhen('tomorrow')}>
            Morgen
          </button>
          <button type="button" className={when === 'today' ? 'on' : ''} onClick={() => setWhen('today')}>
            Heute
          </button>
        </div>
      </div>
      <p className="hint">
        {target > current ? 'Höher als dein jetziges Ziel. Kein Drama, ehrliche Ziele schlagen unrealistische. ' : ''}
        {hasFuture ? 'Deine geplanten Stufen ab diesem Tag werden durch das neue Ziel ersetzt. ' : ''}
        Vergangene Tage bleiben, wie sie waren.
      </p>
      <button
        className="btn primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await onSave(from, target)
          setBusy(false)
        }}
      >
        Ziel speichern
      </button>
      <button className="btn ghost" onClick={onCancel}>
        Abbrechen
      </button>
    </div>
  )
}

function Calendar({ results, today, todayCount, todayTarget, start }: { results: { day: string; count: number; target: number; hit: boolean }[]; today: string; todayCount: number; todayTarget: number; start: string }) {
  const map = new Map(results.map((r) => [r.day, r]))
  // bis 8 Wochen, Montag als Wochenbeginn, nur Wochen seit Start
  const t = parseDay(today)
  const offset = (t.getDay() + 6) % 7
  const startMon = addDays(start, -((parseDay(start).getDay() + 6) % 7))
  const weeks = Math.min(8, Math.max(1, Math.round((parseDay(addDays(today, -offset)).getTime() - parseDay(startMon).getTime()) / (7 * 86400000)) + 1))
  const first = addDays(today, -offset - 7 * (weeks - 1))
  const cells: string[] = []
  for (let i = 0; i < weeks * 7; i++) cells.push(addDays(first, i))
  const order = [1, 2, 3, 4, 5, 6, 0]
  return (
    <div className="cal">
      {order.map((d) => (
        <span key={d} className="cal-h">
          {WEEKDAYS[d]}
        </span>
      ))}
      {cells.map((d) => {
        const r = map.get(d)
        const isToday = d === today
        const cls = isToday ? `today ${todayCount > todayTarget ? 'miss' : ''}` : r ? (r.hit ? 'hit' : 'miss') : d < start || d > today ? 'off' : 'none'
        const label = r ? `${fmtDate(d)}: ${r.count} Snus, Limit ${r.target}` : isToday ? `Heute: ${todayCount} Snus, Limit ${todayTarget}` : fmtDate(d)
        return (
          <span key={d} className={`cal-c ${cls}`} title={label} aria-label={label}>
            {r ? r.count : isToday ? todayCount : ''}
          </span>
        )
      })}
    </div>
  )
}
