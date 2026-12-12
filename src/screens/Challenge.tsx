import { useMemo } from 'react'
import { Icon } from '../components/Icon'
import { PointsRules } from '../components/Rules'
import { buildPlayers, weekStart, weekWins, type Player } from '../lib/challenge'
import { WEEKDAYS, addDays, fmtDayShort, parseDay } from '../lib/date'
import { num } from '../lib/format'
import type { UserData } from '../lib/useUserData'

const gapFmt = (h: number) => (h >= 24 ? `${Math.floor(h / 24)} T ${Math.floor(h % 24)} h` : h >= 1 ? `${Math.floor(h)} h ${Math.floor((h % 1) * 60)} min` : `${Math.floor(h * 60)} min`)

interface Metric {
  label: string
  value: (p: Player) => number | null
  fmt: (p: Player) => string
}

/** Nur faire Vergleiche: alles misst sich am eigenen Limit oder Ausgangswert */
const METRICS: Metric[] = [
  { label: 'Tage im Ziel (7 Tage)', value: (p) => p.g.hitRate7, fmt: (p) => (p.g.hitRate7 === null ? '–' : `${Math.round(p.g.hitRate7 * 100)} %`) },
  { label: 'Weniger als vor dem Start', value: (p) => p.s.reductionPct, fmt: (p) => (p.s.reductionPct === null ? '–' : `${num(p.s.reductionPct)} %`) },
  { label: 'Aktuelle Serie', value: (p) => p.g.streak, fmt: (p) => `${p.g.streak} T` },
  { label: 'Längste Pause', value: (p) => p.gapH, fmt: (p) => gapFmt(p.gapH) },
]

function winnerOf(m: Metric, players: Player[]): string | null {
  const vals = players.map((p) => ({ id: p.id, v: m.value(p) })).filter((x) => x.v !== null) as { id: string; v: number }[]
  if (vals.length < 2) return null
  const best = Math.max(...vals.map((x) => x.v))
  const top = vals.filter((x) => Math.abs(x.v - best) < 1e-9)
  return top.length === 1 ? top[0].id : null
}

export function Challenge({ users, meId }: { users: UserData[] | null; meId: string }) {
  const players = useMemo(() => (users ? buildPlayers(users, meId) : []), [users, meId])
  const wins = useMemo(() => weekWins(players), [players])

  if (!users)
    return (
      <div className="splash inline">
        <div className="loader" />
      </div>
    )
  if (players.length < 2)
    return (
      <div className="page">
        <h1>Challenge</h1>
        <section className="card cta-card">
          <span className="lr-icon accent">
            <Icon name="users" size={18} />
          </span>
          <div className="lr-main">
            <span className="lr-title">Dein Gegner kneift noch</span>
            <p>Sobald die zweite Person eingerichtet und freigeschaltet ist, startet hier automatisch das Wochenduell. Bis dahin: Punkte sammeln, die zählen ab Montag.</p>
          </div>
        </section>
        <section className="section">
          <PointsRules title="So funktioniert das Duell" />
        </section>
      </div>
    )

  const [a, b] = players
  const today = players[0].s.today
  const mon = weekStart(today)
  const lead = a.weekPoints === b.weekPoints ? null : a.weekPoints > b.weekPoints ? a : b
  const diff = Math.abs(a.weekPoints - b.weekPoints)
  const wd = (parseDay(today).getDay() + 6) % 7 // 0 = Montag
  const daysLeft = 6 - wd
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i))
  const tot = a.weekPoints + b.weekPoints

  return (
    <div className="page">
      <h1>Challenge</h1>

      {/* Wochenstand */}
      <section className="card score">
        <p className="score-week">
          Woche {fmtDayShort(mon)} – {fmtDayShort(addDays(mon, 6))} · {daysLeft === 0 ? 'letzter Tag' : `noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'}`}
        </p>
        <div className="score-grid">
          <PlayerCol p={a} leader={lead?.id === a.id} />
          <span className="score-vs">VS</span>
          <PlayerCol p={b} leader={lead?.id === b.id} />
        </div>
        <div className="splitbar">
          <i style={{ width: `${tot ? (a.weekPoints / tot) * 100 : 50}%`, background: a.color }} />
          <i style={{ flex: 1, background: b.color }} />
        </div>
        <p className="score-msg">{lead ? `${lead.isMe ? 'Du führst' : `${lead.name} führt`} mit ${diff} ${diff === 1 ? 'Punkt' : 'Punkten'}${lead.isMe ? '. Läuft bei dir.' : '. Zeit für ein Comeback.'}` : 'Gleichstand. Alles offen.'}</p>
        <p className="score-season">
          <Icon name="trophy" size={14} /> Wochensiege {a.name} {wins[a.id]} : {wins[b.id]} {b.name}
        </p>
      </section>

      {/* Diese Woche Tag für Tag */}
      <section className="section">
        <div className="section-head">
          <h2>Diese Woche</h2>
          <span className="faint small">Punkte pro Tag</span>
        </div>
        <div className="card">
          <table className="week-table">
            <thead>
              <tr>
                <th />
                {week.map((d) => (
                  <th key={d}>{WEEKDAYS[parseDay(d).getDay()]}</th>
                ))}
                <th className="total">Σ</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.id}>
                  <td>
                    <i className="dot" style={{ background: p.color, marginRight: 6 }} />
                    {p.name}
                  </td>
                  {week.map((d) => {
                    if (d > today || d < p.data.profile.start_date)
                      return (
                        <td key={d}>
                          <span className="wk" />
                        </td>
                      )
                    if (d === today)
                      return (
                        <td key={d}>
                          <span className={`wk live ${p.g.todayHit ? '' : 'miss'}`} title="heute, vorläufig">
                            {p.g.todayXp}
                          </span>
                        </td>
                      )
                    const r = p.g.results.find((x) => x.day === d)
                    return (
                      <td key={d}>
                        <span className={`wk ${r ? (r.hit ? 'hit' : 'miss') : ''}`} title={r ? `${r.count} von max. ${r.target}` : ''}>
                          {p.g.xpByDay[d] ?? 0}
                        </span>
                      </td>
                    )
                  })}
                  <td className="total">{p.weekPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="legend">
            <span>
              <i className="sw-hit" /> im Ziel
            </span>
            <span>
              <i className="sw-miss" /> über dem Limit
            </span>
            <span>
              <i className="sw-today" /> heute, vorläufig
            </span>
          </div>
        </div>
      </section>

      {/* Vergleich */}
      <section className="section">
        <div className="section-head">
          <h2>Im Vergleich</h2>
        </div>
        <div className="card">
          <div className="cmp-head">
            <span style={{ color: a.color }}>{a.name}</span>
            <span />
            <span style={{ color: b.color }}>{b.name}</span>
          </div>
          <ul className="cmp">
            {METRICS.map((m) => {
              const w = winnerOf(m, players)
              return (
                <li key={m.label}>
                  <span className={`cmp-v left ${w === a.id ? 'win' : ''}`}>{m.fmt(a)}</span>
                  <span className="cmp-l">{m.label}</span>
                  <span className={`cmp-v right ${w === b.id ? 'win' : ''}`}>{m.fmt(b)}</span>
                </li>
              )
            })}
          </ul>
          <p className="hint">Verglichen wird nur, was sich am eigenen Limit oder Ausgangswert misst. Geld und absolute Mengen hängen vom Startkonsum ab und stehen deshalb nur im eigenen Analytics.</p>
        </div>
      </section>

      <section className="section">
        <PointsRules title="So funktioniert das Duell" />
      </section>
    </div>
  )
}

function PlayerCol({ p, leader }: { p: Player; leader: boolean }) {
  const t = p.g.todayTarget
  const over = p.s.todayCount > t
  return (
    <div className="score-player">
      <div className="avatar" style={{ background: p.color }}>
        {p.initial}
        {leader && (
          <span className="lead-mark" aria-label="führt">
            <Icon name="crown" size={12} stroke={2.2} />
          </span>
        )}
      </div>
      <span className="score-name">
        {p.name}
        {p.isMe && <small> (du)</small>}
      </span>
      <b className="score-pts">{num(p.weekPoints)}</b>
      <span className={`score-today ${over ? 'over' : ''}`}>
        heute {p.s.todayCount} / {t === 0 ? '0' : num(t, t % 1 ? 1 : 0)}
      </span>
    </div>
  )
}
