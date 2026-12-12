import { useMemo } from 'react'
import { MultiLine } from '../components/Charts'
import { buildPlayers, weekStart, weekWins, type Player } from '../lib/challenge'
import { addDays, fmtDayShort, fmtDuration, parseDay } from '../lib/date'
import { money, num } from '../lib/format'
import type { UserData } from '../lib/useUserData'

interface Metric {
  label: string
  hint?: string
  value: (p: Player) => number | null
  fmt: (p: Player) => string
  better: 'high' | 'low' | null // null = nur Info, kein Punkt
}

const METRICS: Metric[] = [
  { label: 'Ziel erreicht (7 Tage)', value: (p) => p.g.hitRate7, fmt: (p) => (p.g.hitRate7 === null ? '–' : `${Math.round(p.g.hitRate7 * 100)} %`), better: 'high' },
  { label: 'Weniger als vorher', hint: 'Ø 7 Tage vs. Ausgangswert', value: (p) => p.s.reductionPct, fmt: (p) => (p.s.reductionPct === null ? '–' : `${num(p.s.reductionPct)} %`), better: 'high' },
  { label: 'Aktuelle Serie', value: (p) => p.g.streak, fmt: (p) => `${p.g.streak} T`, better: 'high' },
  { label: 'Beste Serie', value: (p) => p.g.bestStreak, fmt: (p) => `${p.g.bestStreak} T`, better: 'high' },
  { label: 'Längste Pause', value: (p) => p.gapH, fmt: (p) => fmtDuration(p.gapH * 3600000), better: 'high' },
  { label: 'Level · Punkte total', value: (p) => p.g.xp, fmt: (p) => `${p.g.level} · ${num(p.g.xp)}`, better: 'high' },
  { label: 'Abzeichen', value: (p) => p.g.badges.filter((b) => b.done).length, fmt: (p) => `${p.g.badges.filter((b) => b.done).length}/${p.g.badges.length}`, better: 'high' },
  { label: 'Geld gespart', hint: 'abhängig vom Ausgangswert', value: (p) => p.s.saved, fmt: (p) => money(p.s.saved, p.data.profile.currency), better: null },
  { label: 'Ø Snus pro Tag (7 Tage)', hint: 'abhängig vom Ausgangswert', value: (p) => p.s.avg7, fmt: (p) => (p.s.avg7 === null ? '–' : num(p.s.avg7, 1)), better: null },
]

function winnerOf(m: Metric, players: Player[]): string | null {
  if (!m.better) return null
  const vals = players.map((p) => ({ id: p.id, v: m.value(p) })).filter((x) => x.v !== null) as { id: string; v: number }[]
  if (vals.length < 2) return null
  const best = m.better === 'high' ? Math.max(...vals.map((x) => x.v)) : Math.min(...vals.map((x) => x.v))
  const top = vals.filter((x) => Math.abs(x.v - best) < 1e-9)
  return top.length === 1 ? top[0].id : null
}

export function Challenge({ users, meId }: { users: UserData[] | null; meId: string }) {
  const players = useMemo(() => (users ? buildPlayers(users, meId) : []), [users, meId])
  const wins = useMemo(() => weekWins(players), [players])

  if (!users) return <div className="splash inline"><div className="loader" /></div>
  if (players.length < 2)
    return (
      <div className="page">
        <h1>Challenge</h1>
        <section className="card glass cta">
          <h3>Dein Gegner kneift noch</h3>
          <p className="muted">Sobald die zweite Person die App geöffnet und eingerichtet hat, startet hier automatisch das Duell.</p>
          <ol className="howto">
            <li>
              <b>Einladen:</b> Der Besitzer der App teilt diese Seite über das Teilen-Menü von Claude mit der zweiten Person (Rolle „Bearbeiter“).
            </li>
            <li>
              <b>Öffnen:</b> Die zweite Person öffnet den Link, mit ihrem eigenen Claude-Konto angemeldet, und legt ihn auf den Startbildschirm.
            </li>
            <li>
              <b>Einrichten:</b> Nach ihrer kurzen Einrichtung erscheinen beide hier im Wochenduell.
            </li>
          </ol>
        </section>
      </div>
    )

  const [a, b] = players
  const today = players[0].s.today
  const mon = weekStart(today)
  const lead = a.weekPoints === b.weekPoints ? null : a.weekPoints > b.weekPoints ? a : b
  const diff = Math.abs(a.weekPoints - b.weekPoints)
  const wd = (parseDay(today).getDay() + 6) % 7 // 0 = Montag

  // Punkte pro Tag, letzte 14 Tage
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
  const series = players.map((p) => ({
    name: p.name,
    color: p.color,
    values: days.map((d) => (d === today ? p.g.todayXp : d < p.data.profile.start_date ? null : (p.g.xpByDay[d] ?? 0))),
  }))

  let scoreA = 0
  let scoreB = 0
  const rows = METRICS.map((m) => {
    const w = winnerOf(m, players)
    if (w === a.id) scoreA++
    if (w === b.id) scoreB++
    return { m, w }
  })

  return (
    <div className="page">
      <h1>Challenge</h1>

      {/* Wochen-Scoreboard */}
      <section className="card glass scoreboard">
        <p className="sb-week">
          Woche {fmtDayShort(mon)} – {fmtDayShort(addDays(mon, 6))} · noch {6 - wd} {6 - wd === 1 ? 'Tag' : 'Tage'}
        </p>
        <div className="sb-row">
          <PlayerHead p={a} leader={lead?.id === a.id} />
          <div className="sb-vs">VS</div>
          <PlayerHead p={b} leader={lead?.id === b.id} />
        </div>
        <div className="sb-bar">
          <i style={{ width: `${a.weekPoints + b.weekPoints ? (a.weekPoints / (a.weekPoints + b.weekPoints)) * 100 : 50}%`, background: a.color }} />
          <i style={{ flex: 1, background: b.color }} />
        </div>
        <p className="sb-lead">{lead ? `${lead.isMe ? 'Du führst' : `${lead.name} führt`} mit ${diff} ${diff === 1 ? 'Punkt' : 'Punkten'}${lead.isMe ? '. Läuft bei dir!' : '. Zeit für ein Comeback!'}` : 'Gleichstand. Alles offen!'}</p>
        <p className="tiny muted center">
          Wochensiege {wins[a.id]} : {wins[b.id]} · Punkte inkl. heute (vorläufig)
        </p>
      </section>

      {/* Heute */}
      <section className="card glass">
        <h3>Heute</h3>
        <div className="today-duel">
          {players.map((p) => {
            const t = p.g.todayTarget
            const over = p.s.todayCount > t
            return (
              <div key={p.id} className="td-col">
                <span className="td-name">
                  <i className="dot" style={{ background: p.color }} /> {p.name}
                </span>
                <b className={over ? 'over' : ''}>
                  {p.s.todayCount}
                  <small> / max. {num(t, t % 1 ? 1 : 0)}</small>
                </b>
                <div className="bar">
                  <i style={{ width: `${Math.min(100, t ? (p.s.todayCount / t) * 100 : p.s.todayCount ? 100 : 0)}%`, background: over ? 'var(--status-serious)' : p.color }} />
                </div>
                <span className="tiny muted">{over ? 'über dem Ziel' : `noch ${num(t - p.s.todayCount, 0)} übrig`}</span>
              </div>
            )
          })}
        </div>
      </section>

      {/* Gegenüberstellung */}
      <section className="card glass">
        <div className="card-head">
          <h3>Direktvergleich</h3>
          <span className="pill">
            {scoreA} : {scoreB}
          </span>
        </div>
        <div className="cmp-head">
          <span style={{ color: a.color }}>{a.name}</span>
          <span />
          <span style={{ color: b.color }}>{b.name}</span>
        </div>
        <ul className="cmp">
          {rows.map(({ m, w }) => (
            <li key={m.label} className={m.better ? '' : 'info'}>
              <span className={`cmp-v left ${w === a.id ? 'win' : ''}`}>
                {w === a.id && <span className="crown">👑</span>}
                {m.fmt(a)}
              </span>
              <span className="cmp-l">
                {m.label}
                {m.hint && <small>{m.hint}</small>}
              </span>
              <span className={`cmp-v right ${w === b.id ? 'win' : ''}`}>
                {m.fmt(b)}
                {w === b.id && <span className="crown">👑</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="hint">Fair Play: Kronen gibt es nur für Werte, die sich am eigenen Ziel oder Ausgangswert messen. Geld und Ø Snus hängen vom Startkonsum ab und dienen nur zur Info.</p>
      </section>

      {/* Zielerreichung */}
      <section className="card glass">
        <h3>Ziel erreicht – letzte 14 Tage</h3>
        <div className="strips">
          {players.map((p) => (
            <div key={p.id} className="strip">
              <span className="strip-name">{p.name}</span>
              <div className="strip-cells">
                {days.map((d) => {
                  const r = p.g.results.find((x) => x.day === d)
                  const cls = d === today ? 'today' : r ? (r.hit ? 'hit' : 'miss') : 'off'
                  return (
                    <span key={d} className={`cal-c ${cls}`} title={r ? `${fmtDayShort(d)}: ${r.count} von max. ${r.target}` : fmtDayShort(d)}>
                      {r ? (r.hit ? '✓' : '✕') : ''}
                    </span>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Punkte-Verlauf */}
      <section className="card glass">
        <h3>Punkte pro Tag</h3>
        <MultiLine labels={days.map(fmtDayShort)} series={series} unit=" P" />
        <div className="legend">
          {players.map((p) => (
            <span key={p.id}>
              <i style={{ background: p.color }} /> {p.name}
            </span>
          ))}
        </div>
      </section>
    </div>
  )
}

function PlayerHead({ p, leader }: { p: Player; leader: boolean }) {
  return (
    <div className={`sb-player ${leader ? 'lead' : ''}`}>
      <div className="avatar" style={{ borderColor: p.color, boxShadow: leader ? `0 0 24px ${p.color}` : undefined }}>
        {leader && <span className="avatar-crown">👑</span>}
        <span style={{ color: p.color }}>{p.initial}</span>
      </div>
      <span className="sb-name">
        {p.name}
        {p.isMe && <small> (du)</small>}
      </span>
      <b className="sb-points">{num(p.weekPoints)}</b>
      <span className="tiny muted">
        🔥 {p.g.streak} · Lvl {p.g.level}
      </span>
    </div>
  )
}
