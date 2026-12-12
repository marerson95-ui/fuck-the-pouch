import { useMemo } from 'react'
import { Icon } from '../components/Icon'
import { computeStats } from '../lib/calc'
import { fmtDuration } from '../lib/date'
import type { UserData } from '../lib/useUserData'
import { DISCLAIMER, FACTS, MILESTONES } from '../health'

const fmtH = (h: number) => (h < 2 ? 'nach ≈ 75 Min.' : h < 48 ? `nach ${h} Std.` : `nach ${Math.round(h / 24)} Tagen`)

export function Health({ data }: { data: UserData }) {
  const s = useMemo(() => computeStats(data.profile, data.events), [data.profile, data.events])
  const sinceH = (s.sinceLastMs ?? 0) / 3600000
  const nextIdx = MILESTONES.findIndex((m) => m.hours > sinceH)
  const next = nextIdx >= 0 ? MILESTONES[nextIdx] : null
  const prevH = nextIdx > 0 ? MILESTONES[nextIdx - 1].hours : 0

  return (
    <div className="page embedded">
      <section className="card since" style={{ marginTop: 0 }}>
        <span className="eyebrow">Seit deinem letzten Snus</span>
        <div className="big-num">{fmtDuration(s.sinceLastMs ?? 0)}</div>
        {next ? (
          <>
            <div className="bar">
              <i style={{ width: `${Math.min(100, ((sinceH - prevH) / (next.hours - prevH)) * 100)}%` }} />
            </div>
            <p className="small muted">
              Nächster Meilenstein: <b style={{ color: 'var(--text)' }}>{next.title}</b>
            </p>
          </>
        ) : (
          <p className="small good-t" style={{ marginTop: 10 }}>
            Alle Meilensteine erreicht.
          </p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Meilensteine</h2>
        </div>
        <div className="card">
          <ol className="timeline">
            {MILESTONES.map((m, i) => {
              const done = sinceH >= m.hours
              return (
                <li key={m.title} className={done ? 'done' : i === nextIdx ? 'next' : ''}>
                  <span className="tl-dot">{done && <Icon name="check" size={14} stroke={2.6} />}</span>
                  <div className="tl-body">
                    <span className="tl-time">{fmtH(m.hours)}</span>
                    <b>{m.title}</b>
                    {i === nextIdx && <p>{m.text}</p>}
                  </div>
                </li>
              )
            })}
          </ol>
          <p className="hint">Gezählt ab deinem letzten erfassten Snus. Die Studien beziehen sich auf vollständigen Verzicht; bei Reduktion zeigen die Meilensteine, was eine längere Pause bewirkt.</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Was die Forschung zeigt</h2>
        </div>
        <div className="card flush">
          {FACTS.map((f) => (
            <details key={f.title} className="fact">
              <summary>
                <span className="lr-icon">
                  <Icon name={f.icon} size={18} />
                </span>
                <span>{f.title}</span>
                <Icon name="chevronDown" size={18} className="chev" />
              </summary>
              <p>{f.text}</p>
            </details>
          ))}
        </div>
      </section>

      <p className="hint" style={{ margin: '16px 6px 0' }}>
        {DISCLAIMER}
      </p>
    </div>
  )
}
