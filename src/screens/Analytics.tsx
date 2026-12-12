import { useMemo, useState } from 'react'
import { BarChart, LineChart, type Datum, type RefLine } from '../components/Charts'
import { computeStats } from '../lib/calc'
import { getPhases, targetFor } from '../lib/goals'
import { WEEKDAYS, fmtDayShort, parseDay } from '../lib/date'
import { money, num } from '../lib/format'
import type { UserData } from '../lib/useUserData'

const RANGES = [
  { d: 14, label: '14 T' },
  { d: 30, label: '30 T' },
  { d: 90, label: '90 T' },
  { d: 0, label: 'Alles' },
]

export function Analytics({ data }: { data: UserData }) {
  const p = data.profile
  const [range, setRange] = useState(30)
  const s = useMemo(() => computeStats(p, data.events), [p, data.events])
  const days = range ? s.days.slice(-range) : s.days
  const phases = getPhases(p)

  const perDay: Datum[] = days.map((d) => ({ label: fmtDayShort(d), value: s.counts[d], tip: `${WEEKDAYS[parseDay(d).getDay()]} ${fmtDayShort(d)}: ${s.counts[d]} von max. ${targetFor(phases, d)}` }))
  const refs: RefLine[] = [{ value: p.baseline_per_day, label: `vorher ${num(p.baseline_per_day, 1)}`, kind: 'baseline' }]
  const steps = days.map((d) => targetFor(phases, d))

  // kumulativ gespart (über gesamten Zeitraum, dann Ausschnitt)
  let cum = 0
  const cumAll: Record<string, number> = {}
  for (const d of s.days) {
    cum += (p.baseline_per_day - s.counts[d]) * s.pricePerPouch
    cumAll[d] = cum
  }
  const savedSeries: Datum[] = days.map((d) => ({ label: fmtDayShort(d), value: Math.round(cumAll[d] * 100) / 100, tip: `${fmtDayShort(d)}: ${money(cumAll[d], p.currency)} gespart` }))

  const hourly: Datum[] = s.hourly.map((v, h) => ({ label: `${h}`, value: v, tip: `${h}–${h + 1} Uhr: ${v} Snus (30 Tage)` }))
  const wdOrder = [1, 2, 3, 4, 5, 6, 0]
  const weekday: Datum[] = wdOrder.map((i) => ({ label: WEEKDAYS[i], value: s.weekdayAvg[i] === null ? null : Math.round((s.weekdayAvg[i] as number) * 10) / 10, tip: `${WEEKDAYS[i]}: Ø ${s.weekdayAvg[i] === null ? '–' : num(s.weekdayAvg[i] as number, 1)} Snus` }))

  const peakHour = s.hourly.indexOf(Math.max(...s.hourly))
  const closedDays = s.days.length - 1

  return (
    <div className="page">
      <h1>Analysen</h1>
      <div className="seg">
        {RANGES.map((r) => (
          <button key={r.d} className={range === r.d ? 'on' : ''} onClick={() => setRange(r.d)}>
            {r.label}
          </button>
        ))}
      </div>

      <div className="tiles">
        <div className="tile glass">
          <span className="tile-label">Ziel erreicht</span>
          <span className="tile-value">
            {s.targetHitDays}/{closedDays}
          </span>
          <span className="tile-sub">abgeschlossene Tage</span>
        </div>
        <div className="tile glass">
          <span className="tile-label">Serie aktuell / beste</span>
          <span className="tile-value">
            {s.currentStreakTarget} / {s.bestStreakTarget}
          </span>
          <span className="tile-sub">Tage in Folge im Ziel</span>
        </div>
        <div className="tile glass">
          <span className="tile-label">Ausgegeben seit Start</span>
          <span className="tile-value">{money(s.spent, p.currency)}</span>
          <span className="tile-sub">{num(s.totalActual)} Snus</span>
        </div>
        <div className="tile glass">
          <span className="tile-label">Häufigste Uhrzeit</span>
          <span className="tile-value">{s.hourly.some((v) => v > 0) ? `${peakHour}–${peakHour + 1} Uhr` : '–'}</span>
          <span className="tile-sub">letzte 30 Tage</span>
        </div>
      </div>

      <section className="card glass">
        <h3>Snus pro Tag</h3>
        <BarChart data={perDay} refs={refs} steps={steps} unit=" Snus" />
        <Legend items={[{ cls: 'sw-bar', label: 'Snus' }, { cls: 'sw-base', label: 'Ausgangswert' }, { cls: 'sw-target', label: 'Tagesziel (Stufenplan)' }]} />
      </section>

      <section className="card glass">
        <h3>Gespartes Geld (kumulativ, {p.currency})</h3>
        <LineChart data={savedSeries} area color="var(--series-3)" />
      </section>

      <section className="card glass">
        <h3>Uhrzeit-Muster (letzte 30 Tage)</h3>
        <BarChart data={hourly} color="var(--series-7)" height={140} unit="" />
        <p className="hint">Zeigt, wann du am häufigsten zum Snus greifst. So erkennst du deine Auslöser (Kaffee? Feierabend? Langeweile?).</p>
      </section>

      <section className="card glass">
        <h3>Ø Snus nach Wochentag</h3>
        <BarChart data={weekday} color="var(--series-2)" height={140} />
      </section>

    </div>
  )
}

function Legend({ items }: { items: { cls: string; label: string }[] }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.label}>
          <i className={i.cls} /> {i.label}
        </span>
      ))}
    </div>
  )
}
