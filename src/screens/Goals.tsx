import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { Medal } from '../components/Medal'
import { PlanWizard, Stepper } from '../components/PlanWizard'
import { PointsRules } from '../components/Rules'
import { Sheet } from '../components/Sheet'
import { computeStats } from '../lib/calc'
import { WEEKDAYS, addDays, dayKey, daysBetween, parseDay } from '../lib/date'
import { MEDAL_LABEL, computeGame, fmtDate, getPhases, medalFor, mergePlan, type Badge, type PhaseStat } from '../lib/goals'
import { num } from '../lib/format'
import type { Store } from '../lib/store'
import type { UserData } from '../lib/useUserData'
import type { GoalPhase } from '../types'

const limitText = (t: number) => (t === 0 ? 'snusfrei' : `max. ${num(t, t % 1 ? 1 : 0)}`)

/**
 * Ziele = der Weg. „Heute“ zeigt den Tag, hier geht es um Stufe, Verlauf und Erfolge.
 * 1. Aktuelle Stufe  2. Dein Weg  3. Kalender  4. Erfolge  5. Regeln
 */
export function Goals({ store, data, reload, readOnly }: { store: Store; data: UserData; reload: () => Promise<void>; readOnly: boolean }) {
  const p = data.profile
  const s = useMemo(() => computeStats(p, data.events), [p, data.events])
  const g = useMemo(() => computeGame(p, s, data.events), [p, s, data.events])
  const [sheet, setSheet] = useState<'none' | 'wizard' | 'change'>('none')
  const [badge, setBadge] = useState<Badge | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function saveGoals(goals: GoalPhase[]) {
    try {
      const cur = goals.filter((x) => x.from <= s.today).pop() ?? goals[0]
      await store.updateProfile({ ...p, goals, target_per_day: cur?.target ?? p.target_per_day })
      setSheet('none')
      await reload()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  const cp = g.currentPhase
  const hasPlan = g.phaseStats.length > 1 || g.phaseStats.some((x) => x.to !== null)
  const target = g.todayTarget
  const runningMedal = cp && cp.closedDays ? medalFor(cp.rate) : null
  const unlocked = g.badges.filter((b) => b.done)
  const ordered = [...unlocked, ...g.badges.filter((b) => !b.done).sort((a, b) => b.progress - a.progress)]
  const xpInLevel = g.xp - g.levelFloor
  const xpSpan = g.levelNext - g.levelFloor

  // Tage der laufenden Stufe (für die Punktreihe), max. 14 sichtbar
  const stageDays = cp && cp.to ? daysBetween(cp.from, cp.to) : []
  const resultMap = new Map(g.results.map((r) => [r.day, r]))

  return (
    <div className="page">
      <h1>Ziele</h1>

      {/* 1 · Aktuelle Stufe */}
      <section className="card stage-hero">
        <span className="eyebrow">{hasPlan && cp ? `Stufe ${cp.index + 1} von ${g.phaseStats.length}` : 'Dein Tageslimit'}</span>
        <div className="stage-limit">
          <b>{target === 0 ? 'Snusfrei' : `max. ${num(target, target % 1 ? 1 : 0)}`}</b>
          {target !== 0 && <span>Snus pro Tag</span>}
        </div>
        <p className="stage-meta">
          {cp && cp.to && cp.plannedDays && cp.dayNo
            ? `Tag ${cp.dayNo} von ${cp.plannedDays} · bis ${fmtDate(cp.to)}`
            : cp
              ? `Gilt seit ${fmtDate(cp.from)}, ohne Enddatum`
              : ''}
        </p>

        {stageDays.length > 0 && stageDays.length <= 14 && (
          <>
            <div className="daydots" aria-label="Tage dieser Stufe">
              {stageDays.map((d) => {
                const r = resultMap.get(d)
                const isToday = d === s.today
                const cls = r ? (r.hit ? 'hit' : 'miss') : isToday ? 'today' : ''
                return (
                  <span key={d} className={cls} title={r ? `${fmtDate(d)}: ${r.count} Snus` : fmtDate(d)}>
                    {r ? r.count : isToday ? s.todayCount : WEEKDAYS[parseDay(d).getDay()]}
                  </span>
                )
              })}
            </div>
            <div className="daydots-legend">
              <span>{fmtDate(stageDays[0])}</span>
              <span>Zahl = Snus am Tag</span>
              <span>{fmtDate(stageDays[stageDays.length - 1])}</span>
            </div>
          </>
        )}

        {hasPlan && cp && (
          <div className="medal-line">
            <Medal kind={runningMedal} size={26} />
            <span>
              {cp.closedDays === 0 ? (
                'Medaille: Gold ab 90 %, Silber ab 75 %, Bronze ab 50 % der Tage im Ziel.'
              ) : runningMedal ? (
                <>
                  <b>Auf {MEDAL_LABEL[runningMedal]}-Kurs</b> · {cp.hits} von {cp.closedDays} {cp.closedDays === 1 ? 'Tag' : 'Tagen'} im Ziel
                </>
              ) : (
                <>
                  <b>Noch keine Medaille in Reichweite</b> · {cp.hits} von {cp.closedDays} im Ziel
                </>
              )}
            </span>
          </div>
        )}

        {g.nextPhase && (
          <p className="next-line">
            <Icon name="chevronRight" size={16} />
            Danach {limitText(g.nextPhase.target)} ab {fmtDate(g.nextPhase.from)}
          </p>
        )}

        {!readOnly && (
          <div className="row">
            <button className="btn small" onClick={() => setSheet('change')}>
              Limit ändern
            </button>
            <button className={`btn small ${hasPlan ? '' : 'primary'}`} onClick={() => setSheet('wizard')}>
              {hasPlan ? 'Plan anpassen' : 'Stufenplan'}
            </button>
          </div>
        )}
        {err && <p className="note error">{err}</p>}
      </section>

      {/* 2 · Dein Weg */}
      <section className="section">
        <div className="section-head">
          <h2>Dein Weg</h2>
          {g.hitRate7 !== null && <span className="faint small">{Math.round(g.hitRate7 * 100)} % im Ziel (7 Tage)</span>}
        </div>
        {hasPlan ? (
          <div className="card flush">
            <ul className="list stages">
              {g.phaseStats.map((ph) => (
                <StageRow key={ph.from} ph={ph} canDelete={!readOnly && ph.status === 'future'} onDelete={() => saveGoals(getPhases(p).filter((x) => x.from !== ph.from))} />
              ))}
            </ul>
          </div>
        ) : (
          <button className="card cta-card" onClick={() => !readOnly && setSheet('wizard')}>
            <span className="lr-icon accent">
              <Icon name="stairs" size={18} />
            </span>
            <div className="lr-main">
              <span className="lr-title">Mit Stufenplan Schritt für Schritt runter</span>
              <p>Dein Limit sinkt Woche für Woche automatisch. Für jede Stufe gibt es eine Medaille.</p>
            </div>
            <Icon name="chevronRight" size={18} className="lr-chev" />
          </button>
        )}
      </section>

      {/* 3 · Kalender */}
      <section className="section">
        <div className="section-head">
          <h2>Kalender</h2>
        </div>
        <div className="card">
          <Calendar results={g.results} today={s.today} todayCount={s.todayCount} todayTarget={target} start={p.start_date} />
          <div className="legend">
            <span>
              <i className="sw-hit" /> im Ziel
            </span>
            <span>
              <i className="sw-miss" /> über dem Limit
            </span>
            <span>
              <i className="sw-today" /> heute
            </span>
          </div>
        </div>
      </section>

      {/* 4 · Erfolge */}
      <section className="section">
        <div className="section-head">
          <h2>Erfolge</h2>
          <span className="faint small">
            {unlocked.length} von {g.badges.length} Abzeichen
          </span>
        </div>
        <div className="card level-card">
          <div className="level">
            <span className="level-num">{g.level}</span>
            <div className="level-main">
              <b>
                Level {g.level} · {g.levelName}
              </b>
              <div className="bar">
                <i style={{ width: `${(xpInLevel / xpSpan) * 100}%` }} />
              </div>
              <span className="faint tiny num">
                {num(g.xp)} Punkte · noch {num(g.levelNext - g.xp)} bis Level {g.level + 1}
              </span>
            </div>
          </div>
          <div className="stats3">
            <div>
              <b className="streak">{g.streak}</b>
              <span>Serie</span>
            </div>
            <div>
              <b className="record">{g.bestStreak}</b>
              <span>Rekord</span>
            </div>
            <div>
              <b className="medals">{g.phaseStats.filter((x) => x.medal).length}</b>
              <span>Medaillen</span>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="badges">
            {ordered.map((b) => (
              <button key={b.id} className={`badge ${b.done ? 'done' : ''}`} onClick={() => setBadge(b)}>
                <BadgeDisc b={b} />
                <span className="badge-name">{b.title}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 5 · Regeln */}
      <section className="section">
        <PointsRules title="So funktionieren Punkte und Medaillen" />
      </section>

      <Sheet open={sheet === 'change'} onClose={() => setSheet('none')} title="Limit ändern">
        <ChangeGoal current={target} hasFuture={!!g.nextPhase} onSave={(from, t) => saveGoals(mergePlan(getPhases(p), from, [{ from, target: t }]))} />
      </Sheet>
      <Sheet open={sheet === 'wizard'} onClose={() => setSheet('none')} title={hasPlan ? 'Plan anpassen' : 'Stufenplan erstellen'}>
        <PlanWizard bare profile={p} avg7={s.avg7} onSave={saveGoals} />
      </Sheet>
      <Sheet open={!!badge} onClose={() => setBadge(null)} title="Abzeichen">
        {badge && (
          <div className="badge-detail">
            <div className={`badge ${badge.done ? 'done' : ''}`} style={{ cursor: 'default' }}>
              <BadgeDisc b={badge} big />
            </div>
            <h3>{badge.title}</h3>
            <p className="muted">{badge.desc}</p>
            {badge.done ? (
              <p className="pill good" style={{ marginTop: 14 }}>
                <Icon name="check" size={14} stroke={2.4} /> Freigeschaltet
              </p>
            ) : (
              <>
                <div className="bar">
                  <i style={{ width: `${badge.progress * 100}%` }} />
                </div>
                <p className="faint small num">{badge.progressLabel}</p>
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}

function BadgeDisc({ b, big }: { b: Badge; big?: boolean }) {
  const r = 29
  const c = 2 * Math.PI * r
  return (
    <span className="badge-disc">
      <Icon name={b.icon} size={big ? 36 : 24} stroke={big ? 1.6 : 1.75} />
      {!b.done && b.progress > 0 && !big && (
        <svg className="prog" viewBox="0 0 62 62" aria-hidden>
          <circle cx="31" cy="31" r={r} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${c * b.progress} ${c}`} opacity=".8" />
        </svg>
      )}
    </span>
  )
}

function StageRow({ ph, canDelete, onDelete }: { ph: PhaseStat; canDelete: boolean; onDelete: () => void }) {
  const range = ph.to ? `${fmtDate(ph.from)} – ${fmtDate(ph.to)}` : `ab ${fmtDate(ph.from)}`
  const rate = ph.rate !== null ? Math.round(ph.rate * 100) : null
  let sub: string
  if (ph.status === 'future') sub = `${range} · geplant`
  else if (ph.closedDays) sub = `${range} · ${rate} % im Ziel · Ø ${num(ph.avg ?? 0, 1)}`
  else sub = ph.status === 'current' ? `${range} · läuft seit heute` : range
  return (
    <li className={`list-row stage-row ${ph.status}`}>
      {ph.status === 'past' ? (
        <Medal kind={ph.medal} size={28} label={ph.index + 1} />
      ) : (
        <span className={`stage-idx ${ph.status === 'current' ? 'current' : ''}`}>{ph.index + 1}</span>
      )}
      <div className="lr-main">
        <span className="lr-title">{ph.target === 0 ? 'Snusfrei' : `Max. ${num(ph.target, ph.target % 1 ? 1 : 0)} pro Tag`}</span>
        <span className="lr-sub num">{sub}</span>
      </div>
      {ph.status === 'past' && <span className="lr-value small">{ph.medal ? MEDAL_LABEL[ph.medal] : 'ohne'}</span>}
      {ph.status === 'current' && <span className="pill accent">aktuell</span>}
      {canDelete && (
        <button className="icon-btn" aria-label="Stufe entfernen" onClick={onDelete}>
          <Icon name="x" size={16} />
        </button>
      )}
    </li>
  )
}

function ChangeGoal({ current, hasFuture, onSave }: { current: number; hasFuture: boolean; onSave: (from: string, target: number) => Promise<void> }) {
  const today = dayKey(new Date())
  const [target, setTarget] = useState(Math.max(0, current - 1))
  const [when, setWhen] = useState<'tomorrow' | 'today'>('tomorrow')
  const [busy, setBusy] = useState(false)
  const from = when === 'today' ? today : addDays(today, 1)
  return (
    <div>
      <p className="hint">Ein neues Tageslimit ohne Enddatum. Bisherige Tage bleiben, wie sie waren.</p>
      <div className="wz-row" style={{ marginTop: 8 }}>
        <span className="wz-label">Neues Limit</span>
        <Stepper value={target} onChange={(v) => setTarget(Math.max(0, v))} suffix={target === 0 ? 'snusfrei' : 'pro Tag'} />
      </div>
      <div className="field" style={{ marginTop: 6 }}>
        <span>Gilt ab</span>
        <div className="seg" style={{ marginBottom: 0 }}>
          <button type="button" className={when === 'tomorrow' ? 'on' : ''} onClick={() => setWhen('tomorrow')}>
            Morgen
          </button>
          <button type="button" className={when === 'today' ? 'on' : ''} onClick={() => setWhen('today')}>
            Heute
          </button>
        </div>
      </div>
      {(target > current || hasFuture) && (
        <p className="hint tight">
          {target > current ? 'Höher als jetzt. Kein Drama: Ein ehrliches Ziel schlägt ein unrealistisches. ' : ''}
          {hasFuture ? 'Geplante Stufen ab diesem Tag werden ersetzt.' : ''}
        </p>
      )}
      <button
        className="btn primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await onSave(from, target)
          setBusy(false)
        }}
      >
        Speichern
      </button>
    </div>
  )
}

function Calendar({ results, today, todayCount, todayTarget, start }: { results: { day: string; count: number; target: number; hit: boolean }[]; today: string; todayCount: number; todayTarget: number; start: string }) {
  const map = new Map(results.map((r) => [r.day, r]))
  // bis 6 Wochen, Montag als Wochenbeginn, nur Wochen seit Start
  const t = parseDay(today)
  const offset = (t.getDay() + 6) % 7
  const startMon = addDays(start, -((parseDay(start).getDay() + 6) % 7))
  const weeks = Math.min(6, Math.max(1, Math.round((parseDay(addDays(today, -offset)).getTime() - parseDay(startMon).getTime()) / (7 * 86400000)) + 1))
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
        const cls = isToday ? `today ${todayCount > todayTarget ? 'miss' : ''}` : r ? (r.hit ? 'hit' : 'miss') : 'off'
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
