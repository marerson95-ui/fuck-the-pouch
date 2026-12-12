import { useMemo, useState } from 'react'
import { PlanWizard } from '../components/PlanWizard'
import { computeStats } from '../lib/calc'
import { WEEKDAYS, addDays, dayKey, parseDay } from '../lib/date'
import { MEDAL_LABEL, computeGame, fmtDate, getPhases, type PhaseStat } from '../lib/goals'
import { num } from '../lib/format'
import type { Store } from '../lib/store'
import type { UserData } from '../lib/useUserData'
import type { GoalPhase } from '../types'

const MEDAL_ICON = { gold: '🥇', silver: '🥈', bronze: '🥉' } as const

export function Goals({ store, data, reload, readOnly }: { store: Store; data: UserData; reload: () => Promise<void>; readOnly: boolean }) {
  const p = data.profile
  const s = useMemo(() => computeStats(p, data.events), [p, data.events])
  const g = useMemo(() => computeGame(p, s, data.events), [p, s, data.events])
  const [mode, setMode] = useState<'none' | 'wizard' | 'single'>('none')
  const [err, setErr] = useState<string | null>(null)

  async function saveGoals(goals: GoalPhase[]) {
    try {
      const cur = goals.find((x, i) => x.from <= s.today && (!goals[i + 1] || goals[i + 1].from > s.today))
      await store.updateProfile({ ...p, goals, target_per_day: cur?.target ?? p.target_per_day })
      setMode('none')
      await reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  const cp = g.currentPhase
  const total = g.phaseStats.length
  const unlocked = g.badges.filter((b) => b.done)
  const locked = g.badges.filter((b) => !b.done).sort((a, b) => b.progress - a.progress)
  const xpInLevel = g.xp - g.levelFloor
  const xpSpan = g.levelNext - g.levelFloor

  return (
    <div className="page">
      <h1>Ziele</h1>

      {/* Level & Serie */}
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
            {num(g.xp)} XP · noch {num(g.levelNext - g.xp)} XP bis Level {g.level + 1}
          </span>
        </div>
        <div className="streak-box">
          <span className="flame">🔥</span>
          <b>{g.streak}</b>
          <span className="tiny muted">Serie · best {g.bestStreak}</span>
        </div>
      </section>

      {/* Aktuelle Stufe */}
      {cp && (
        <section className="card glass stage-card">
          <div className="card-head">
            <h3>
              Stufe {cp.index + 1} von {total}
            </h3>
            <span className="pill">{cp.target === 0 ? 'snusfrei' : `max. ${num(cp.target, cp.target % 1 ? 1 : 0)} / Tag`}</span>
          </div>
          {cp.plannedDays ? (
            <>
              <div className="bar big">
                <i style={{ width: `${((cp.dayNo ?? 0) / cp.plannedDays) * 100}%` }} />
              </div>
              <p className="muted small">
                Tag {cp.dayNo} von {cp.plannedDays} · {cp.hits} von {cp.closedDays} {cp.closedDays === 1 ? 'Tag' : 'Tagen'} im Ziel
                {g.nextPhase && ` · ab ${fmtDate(g.nextPhase.from)}: ${g.nextPhase.target === 0 ? 'snusfrei' : `max. ${g.nextPhase.target}`}`}
              </p>
            </>
          ) : (
            <p className="muted small">
              Laufende Stufe seit {fmtDate(cp.from)} · {cp.hits} von {cp.closedDays} {cp.closedDays === 1 ? 'Tag' : 'Tagen'} im Ziel
            </p>
          )}
          <p className="hint">Medaille am Ende der Stufe: 🥇 ab 90 % · 🥈 ab 75 % · 🥉 ab 50 % der Tage im Ziel.</p>
        </section>
      )}

      {/* Kalender */}
      <section className="card glass">
        <h3>Kalender</h3>
        <Calendar results={g.results} today={s.today} start={p.start_date} />
        <div className="legend">
          <span>
            <i className="sw-hit" /> ✓ im Ziel
          </span>
          <span>
            <i className="sw-miss" /> ✕ über Ziel
          </span>
          <span>
            <i className="sw-today" /> heute
          </span>
        </div>
      </section>

      {!readOnly && !p.goals?.length && mode === 'none' && (
        <section className="card glass cta">
          <h3>Stufenplan erstellen</h3>
          <p className="muted small">Reduzier in Etappen: Die App setzt dir Schritt für Schritt ein tieferes Tageslimit und zeigt, wie gut du es packst.</p>
          <button className="btn primary" onClick={() => setMode('wizard')}>
            Jetzt planen
          </button>
        </section>
      )}

      {/* Stufenplan / Historie */}
      <section className="card glass">
        <div className="card-head">
          <h3>Stufenplan & Verlauf</h3>
          {g.hitRate7 !== null && <span className="pill">7 Tage: {Math.round(g.hitRate7 * 100)} % im Ziel</span>}
        </div>
        <ol className="stages">
          {g.phaseStats.map((ph) => (
            <StageRow
              key={ph.from}
              ph={ph}
              canDelete={!readOnly && ph.from >= s.today && g.phaseStats.length > 1}
              onDelete={() => saveGoals(getPhases(p).filter((x) => x.from !== ph.from))}
            />
          ))}
        </ol>
        {!readOnly && mode === 'none' && (
          <div className="row">
            <button className="btn small" onClick={() => setMode('wizard')}>
              Plan anpassen
            </button>
            <button className="btn small" onClick={() => setMode('single')}>
              + Einzelne Stufe
            </button>
          </div>
        )}
        {err && <p className="note error">{err}</p>}
      </section>
      {mode === 'wizard' && <PlanWizard profile={p} avg7={s.avg7} title={p.goals?.length ? 'Plan anpassen' : 'Stufenplan erstellen'} onSave={saveGoals} onCancel={() => setMode('none')} />}
      {mode === 'single' && <SingleStage onSave={(ph) => saveGoals(mergeSingle(getPhases(p), ph))} onCancel={() => setMode('none')} />}

      {/* Abzeichen */}
      <section className="card glass">
        <div className="card-head">
          <h3>Abzeichen</h3>
          <span className="pill">
            {unlocked.length} / {g.badges.length}
          </span>
        </div>
        <div className="badges">
          {[...unlocked, ...locked].map((b) => (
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
      </section>


      <details className="card glass rules">
        <summary>So sammelst du Punkte</summary>
        <ul className="list">
          <li>+10 XP für jeden Tag im Tagesziel</li>
          <li>+2 XP je Snus unter dem Limit (max. +10 pro Tag)</li>
          <li>+5 XP für einen ganz snusfreien Tag</li>
          <li>Serienbonus: +1 XP pro Serientag (max. +10 pro Tag)</li>
          <li>Stufe abgeschlossen: +50 XP ab 80 %, +100 XP bei 100 % der Tage im Ziel</li>
        </ul>
        <p className="hint">Gewertet werden abgeschlossene Tage. Der heutige Tag zählt ab Mitternacht.</p>
      </details>
    </div>
  )
}

function mergeSingle(existing: GoalPhase[], ph: GoalPhase): GoalPhase[] {
  return [...existing.filter((x) => x.from !== ph.from), ph].sort((a, b) => a.from.localeCompare(b.from))
}

function StageRow({ ph, canDelete, onDelete }: { ph: PhaseStat; canDelete: boolean; onDelete: () => void }) {
  const range = ph.to ? `${fmtDate(ph.from)} – ${fmtDate(ph.to)}` : `ab ${fmtDate(ph.from)}`
  return (
    <li className={`stage ${ph.status}`}>
      <span className="stage-dot">{ph.status === 'past' ? (ph.medal ? MEDAL_ICON[ph.medal] : '·') : ph.status === 'current' ? '▶' : ''}</span>
      <div className="stage-body">
        <div className="stage-head">
          <b>{ph.target === 0 ? 'Snusfrei' : `Max. ${num(ph.target, ph.target % 1 ? 1 : 0)} pro Tag`}</b>
          <span className="tiny muted">{range}</span>
        </div>
        <span className="tiny muted">
          {ph.status === 'future'
            ? 'geplant'
            : ph.closedDays
              ? `${ph.hits}/${ph.closedDays} Tage im Ziel (${Math.round((ph.rate ?? 0) * 100)} %) · Ø ${num(ph.avg ?? 0, 1)} pro Tag${ph.medal ? ` · ${MEDAL_LABEL[ph.medal]}` : ''}`
              : ph.status === 'current'
                ? 'läuft – erster Tag'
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

function SingleStage({ onSave, onCancel }: { onSave: (ph: GoalPhase) => Promise<void>; onCancel: () => void }) {
  const today = dayKey(new Date())
  const [from, setFrom] = useState(addDays(today, 1))
  const [target, setTarget] = useState(4)
  return (
    <div className="card glass">
      <h3>Einzelne Stufe hinzufügen</h3>
      <div className="grid2">
        <label>
          Gilt ab
          <input type="date" min={today} value={from} onChange={(e) => setFrom(e.target.value || today)} />
        </label>
        <label>
          Max. Snus pro Tag
          <input type="number" inputMode="numeric" min={0} value={target} onChange={(e) => setTarget(Math.max(0, Number(e.target.value) || 0))} />
        </label>
      </div>
      <p className="hint">Die neue Stufe gilt bis zur nächsten geplanten Stufe. Vergangene Tage werden nicht verändert.</p>
      <button className="btn primary" onClick={() => onSave({ from, target })}>
        Stufe speichern
      </button>
      <button className="btn ghost" onClick={onCancel}>
        Abbrechen
      </button>
    </div>
  )
}

function Calendar({ results, today, start }: { results: { day: string; count: number; target: number; hit: boolean }[]; today: string; start: string }) {
  const map = new Map(results.map((r) => [r.day, r]))
  // 8 Wochen, Montag als Wochenbeginn
  const t = parseDay(today)
  const offset = (t.getDay() + 6) % 7
  // nur Wochen seit Start anzeigen (max. 8)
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
        const cls = d === today ? 'today' : r ? (r.hit ? 'hit' : 'miss') : d < start || d > today ? 'off' : 'none'
        const label = r ? `${fmtDate(d)}: ${r.count} von max. ${r.target}` : fmtDate(d)
        return (
          <span key={d} className={`cal-c ${cls}`} title={label} aria-label={label}>
            {r ? (r.hit ? '✓' : '✕') : d === today ? parseDay(d).getDate() : ''}
          </span>
        )
      })}
    </div>
  )
}

