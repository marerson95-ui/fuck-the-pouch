import { useMemo, useState } from 'react'
import { addDays, dayKey } from '../lib/date'
import { buildPlan, fmtDate, getPhases, mergePlan } from '../lib/goals'
import { num } from '../lib/format'
import type { GoalPhase, Profile } from '../types'

const STEPS = [1, 2, 3]
const DURATIONS = [5, 7, 10, 14]

/** Assistent: schrittweiser Reduktionsplan. Bereits begonnene Stufen bleiben unverändert. */
export function PlanWizard({ profile, avg7, onSave, onCancel, title = 'Stufenplan erstellen' }: { profile: Profile; avg7: number | null; onSave: (goals: GoalPhase[]) => Promise<void>; onCancel?: () => void; title?: string }) {
  const today = dayKey(new Date())
  const hasHistory = (profile.goals?.length ?? 0) > 0
  const [startDate, setStartDate] = useState(hasHistory ? addDays(today, 1) : today)
  const base = Math.round(avg7 ?? profile.baseline_per_day)
  const [step, setStep] = useState(2)
  const [startTarget, setStartTarget] = useState(Math.max(0, base - 2))
  const [endTarget, setEndTarget] = useState(0)
  const [days, setDays] = useState(7)
  const [busy, setBusy] = useState(false)

  const plan = useMemo(() => buildPlan({ startDate, startTarget, endTarget, step, daysPerStep: days }), [startDate, startTarget, endTarget, step, days])
  const last = plan[plan.length - 1]

  return (
    <div className="card glass wizard">
      <h3>{title}</h3>
      <p className="hint">Schritt für Schritt statt alles auf einmal: Jede Stufe senkt dein Tageslimit. Bereits begonnene Stufen bleiben in der Historie erhalten.</p>
      <div className="grid2">
        <label>
          Start ab
          <input type="date" value={startDate} min={today} onChange={(e) => setStartDate(e.target.value || today)} />
        </label>
        <label>
          Erstes Tageslimit
          <input type="number" inputMode="numeric" min={0} value={startTarget} onChange={(e) => setStartTarget(Math.max(0, Number(e.target.value) || 0))} />
        </label>
      </div>
      <p className="hint tight">
        Zum Vergleich: vorher {num(profile.baseline_per_day, 1)} pro Tag{avg7 !== null ? `, zuletzt Ø ${num(avg7, 1)}` : ''}.
      </p>
      <div className="field">
        <span>Pro Stufe weniger</span>
        <div className="seg">
          {STEPS.map((s) => (
            <button type="button" key={s} className={step === s ? 'on' : ''} onClick={() => setStep(s)}>
              −{s}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Dauer pro Stufe</span>
        <div className="seg">
          {DURATIONS.map((d) => (
            <button type="button" key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>
              {d} Tage
            </button>
          ))}
        </div>
      </div>
      <label>
        Endziel (Snus pro Tag)
        <input type="number" inputMode="numeric" min={0} value={endTarget} onChange={(e) => setEndTarget(Math.max(0, Number(e.target.value) || 0))} />
      </label>

      <div className="plan-preview">
        {plan.map((ph, i) => (
          <div key={ph.from} className="plan-step">
            <span className="plan-no">{i + 1}</span>
            <span className="plan-date">ab {fmtDate(ph.from)}</span>
            <span className="plan-bar">
              <i style={{ width: `${Math.max(4, (ph.target / Math.max(1, plan[0].target)) * 100)}%` }} />
            </span>
            <b className="plan-target">{ph.target === 0 ? 'snusfrei' : `max. ${num(ph.target, ph.target % 1 ? 1 : 0)}`}</b>
          </div>
        ))}
      </div>
      <p className="plan-summary">
        {last.target === 0 ? `Ziel Null ab ${fmtDate(last.from)}` : `Endziel max. ${last.target} ab ${fmtDate(last.from)}`} · {plan.length} {plan.length === 1 ? 'Stufe' : 'Stufen'}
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
        Plan übernehmen
      </button>
      {onCancel && (
        <button className="btn ghost" onClick={onCancel}>
          Abbrechen
        </button>
      )}
    </div>
  )
}
