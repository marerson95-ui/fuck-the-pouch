import { useMemo } from 'react'
import { computeStats } from '../lib/calc'
import { fmtDuration } from '../lib/date'
import type { UserData } from '../lib/useUserData'
import { DISCLAIMER, FACTS, MILESTONES } from '../health'

export function Health({ data }: { data: UserData }) {
  const s = useMemo(() => computeStats(data.profile, data.events), [data.profile, data.events])
  const sinceH = (s.sinceLastMs ?? 0) / 3600000
  return (
    <div className="page">
      <h1>Gesundheit</h1>
      <p className="muted">Was die Forschung über Snus, Reduktion und Verzicht zeigt.</p>

      <section className="card glass">
        <div className="card-head">
          <h3>Deine Meilensteine</h3>
          <span className="pill">seit letztem Snus: {fmtDuration(s.sinceLastMs ?? 0)}</span>
        </div>
        <ol className="timeline">
          {MILESTONES.map((m) => {
            const done = sinceH >= m.hours
            const f = Math.min(1, sinceH / m.hours)
            return (
              <li key={m.title} className={done ? 'done' : ''}>
                <div className="tl-dot">{done ? '✓' : ''}</div>
                <div className="tl-body">
                  <div className="tl-head">
                    <b>{m.title}</b>
                    <span className="tl-time">{m.hours < 48 ? `${m.hours < 2 ? '≈ 75 Min.' : `${m.hours} Std.`}` : `${Math.round(m.hours / 24)} Tage`}</span>
                  </div>
                  {!done && (
                    <div className="bar">
                      <i style={{ width: `${f * 100}%` }} />
                    </div>
                  )}
                  <p>
                    {m.text}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
        <p className="hint">Die Meilensteine zählen ab deinem letzten erfassten Snus. Bei Reduktion zeigen sie, was eine längere Pause bewirkt; die Studien beziehen sich auf vollständigen Verzicht.</p>
      </section>

      <h2>Was die Forschung zeigt</h2>
      {FACTS.map((f) => (
        <section key={f.title} className="card glass fact">
          <h3>
            <span className="fact-icon">{f.icon}</span> {f.title}
          </h3>
          <p>
            {f.text}
          </p>
        </section>
      ))}

      <p className="note">{DISCLAIMER}</p>
    </div>
  )
}
