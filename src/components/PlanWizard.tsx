import { useMemo, useState } from 'react'
import { addDays, dayKey } from '../lib/date'
import { buildWeeklyPlan, fmtDate, getPhases, mergePlan, TEMPOS, type TempoId } from '../lib/goals'
import { num } from '../lib/format'
import type { GoalPhase, Profile } from '../types'

/**
 * Stufenplan in drei Entscheidungen: Wo stehst du, wo willst du hin, wie schnell.
 * Jede Stufe dauert eine Woche, das Limit sinkt in gleichmässigen, ganzen Schritten.
 * Bereits begonnene Stufen bleiben unverändert in der Historie.
 */
export function PlanWizard({ profile, avg7, onSave, onCancel, title = 'Stufenplan erstellen', bare = false }: { profile: Profile; avg7: number | null; onSave: (goals: GoalPhase[]) => Promise<void>; onCancel?: () => void; title?: string; bare?: boolean }) {
  const today = dayKey(new Date())
  const hasHistory = (profile.goals?.length ?? 0) > 0
  const startDate = hasHistory ? addDays(today, 1) : today
  // Ausgangspunkt: aktueller Schnitt, sonst bisheriger Konsum
  const current = Math.max(1, Math.round(avg7 ?? profile.baseline_per_day))
  const [from, setFrom] = useState(current)
  const [end, setEnd] = useState(0)
  const [tempo, setTempo] = useState<TempoId>('normal')
  const [busy, setBusy] = useState(false)

  const plan = useMemo(() => buildWeeklyPlan({ startDate, from, end, weeks: TEMPOS.find((t) => t.id === tempo)!.weeks }), [startDate, from, end, tempo])
  const last = plan[plan.length - 1]
  const firstCut = from > 0 ? Math.round((1 - plan[0].target / from) * 100) : 0

  return (
    <div className={bare ? 'wizard' : 'card wizard'}>
      {!bare && <h3>{title}</h3>}
      <p className="hint">Dein Tageslimit sinkt jede Woche um einen festen Schritt, bis du am Ziel bist. Drei Angaben genügen.</p>

      <div className="wz-row">
        <span className="wz-label">Heute bei</span>
        <Stepper value={from} onChange={(v) => setFrom(Math.max(1, v))} suffix="pro Tag" />
      </div>
      <p className="hint tight" style={{ marginTop: 0 }}>{avg7 !== null ? `Dein Schnitt der letzten 7 Tage: ${num(avg7, 1)}.` : `Dein Ausgangswert: ${num(profile.baseline_per_day, 1)} pro Tag.`}</p>

      <div className="wz-row">
        <span className="wz-label">Endziel</span>
        <Stepper value={end} onChange={(v) => setEnd(Math.max(0, Math.min(from - 1, v)))} suffix={end === 0 ? 'snusfrei' : 'pro Tag'} />
      </div>

      <div className="field">
        <span>Tempo</span>
        <div className="seg seg3" style={{ marginBottom: 0 }}>
          {TEMPOS.map((t) => (
            <button type="button" key={t.id} className={tempo === t.id ? 'on' : ''} onClick={() => setTempo(t.id)}>
              {t.label}
              <small>{t.weeks} Wochen</small>
            </button>
          ))}
        </div>
      </div>

      <div className="plan-preview">
        {plan.map((ph, i) => (
          <div key={ph.from} className="plan-step">
            <span className="plan-no">{i + 1}</span>
            <span className="plan-date">ab {fmtDate(ph.from)}</span>
            <span className="plan-bar">
              <i style={{ width: `${Math.max(4, (ph.target / Math.max(1, from)) * 100)}%` }} />
            </span>
            <b className="plan-target">{ph.target === 0 ? 'snusfrei' : `max. ${num(ph.target)}`}</b>
          </div>
        ))}
      </div>
      <p className="plan-summary">
        {plan.length} {plan.length === 1 ? 'Stufe' : 'Stufen'} à 1 Woche · {last.target === 0 ? 'snusfrei' : `max. ${last.target} pro Tag`} ab {fmtDate(last.from)}
        {firstCut > 35 && <span className="warn-text"> · Die erste Stufe ist ein grosser Sprung (−{firstCut} %). Ein ruhigeres Tempo macht den Einstieg leichter.</span>}
      </p>
      <button
        className="btn primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await onSave(mergePlan(getPhases(profile), startDate, plan))
          setBusy(false)
        }}
      >
        Plan starten
      </button>
      {onCancel && (
        <button className="btn ghost" onClick={onCancel}>
          Abbrechen
        </button>
      )}
    </div>
  )
}

export function Stepper({ value, onChange, suffix }: { value: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <div className="stepper">
      <button type="button" className="btn" aria-label="Weniger" onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className="stepper-val">
        <b>{value}</b>
        {suffix && <small>{suffix}</small>}
      </span>
      <button type="button" className="btn" aria-label="Mehr" onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  )
}
