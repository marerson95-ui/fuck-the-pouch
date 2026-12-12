import { useMemo, useState } from 'react'
import { BarChart, LineChart, type Datum, type RefLine } from '../components/Charts'
import { Icon } from '../components/Icon'
import { computeStats } from '../lib/calc'
import { getPhases, targetFor } from '../lib/goals'
import { WEEKDAYS, fmtDayShort, parseDay } from '../lib/date'
import { money, num } from '../lib/format'
import type { UserData } from '../lib/useUserData'

const RANGES = [
  { d: 7, label: '7 Tage' },
  { d: 30, label: '30 Tage' },
  { d: 90, label: '90 Tage' },
  { d: 0, label: 'Alles' },
]
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']

/** Statistik: Der Zeitraum gilt für alle Kennzahlen und Diagramme auf dieser Seite. */
export function Analytics({ data }: { data: UserData }) {
  const p = data.profile
  const [range, setRange] = useState(30)
  const s = useMemo(() => computeStats(p, data.events), [p, data.events])
  const phases = getPhases(p)
  const days = range ? s.days.slice(-range) : s.days
  const closed = days.filter((d) => d < s.today)
  const n = closed.length
  const sum = closed.reduce((a, d) => a + s.counts[d], 0)
  const avg = n ? sum / n : null
  const hits = closed.filter((d) => s.counts[d] <= targetFor(phases, d)).length
  const avoidedR = closed.reduce((a, d) => a + (p.baseline_per_day - s.counts[d]), 0)
  const savedR = avoidedR * s.pricePerPouch
  const vsBase = avg !== null && p.baseline_per_day > 0 ? (1 - avg / p.baseline_per_day) * 100 : null

  const perDay: Datum[] = days.map((d) => {
    const t = targetFor(phases, d)
    const over = s.counts[d] > t
    return { label: fmtDayShort(d), value: s.counts[d], color: d === s.today ? 'var(--text-3)' : over ? 'var(--bad)' : 'var(--accent)', tip: `${WEEKDAYS[parseDay(d).getDay()]} ${fmtDayShort(d)}: ${s.counts[d]} von max. ${t}${d === s.today ? ' (heute)' : ''}` }
  })
  const refs: RefLine[] = [{ value: p.baseline_per_day, label: `vorher ${num(p.baseline_per_day, p.baseline_per_day % 1 ? 1 : 0)}`, kind: 'baseline' }]
  const steps = days.map((d) => targetFor(phases, d))

  // kumuliert gespart (seit Start, Ausschnitt nach Zeitraum)
  let cum = 0
  const cumAll: Record<string, number> = {}
  for (const d of s.days) {
    cum += (p.baseline_per_day - s.counts[d]) * s.pricePerPouch
    cumAll[d] = cum
  }
  const savedSeries: Datum[] = days.map((d) => ({ label: fmtDayShort(d), value: Math.round(cumAll[d] * 100) / 100, tip: `${fmtDayShort(d)}: ${money(cumAll[d], p.currency)} gespart` }))

  const wdOrder = [1, 2, 3, 4, 5, 6, 0]
  const weekday: Datum[] = wdOrder.map((i) => ({ label: WEEKDAYS[i], value: s.weekdayAvg[i] === null ? null : Math.round((s.weekdayAvg[i] as number) * 10) / 10, tip: `${WD_LONG[i]}: Ø ${s.weekdayAvg[i] === null ? '–' : num(s.weekdayAvg[i] as number, 1)} Snus` }))
  const wdVals = wdOrder.map((i) => s.weekdayAvg[i])
  const maxWd = wdVals.some((v) => v !== null) ? wdOrder[wdVals.indexOf(Math.max(...wdVals.map((v) => v ?? -1)))] : null
  const peakHour = s.hourly.some((v) => v > 0) ? s.hourly.indexOf(Math.max(...s.hourly)) : null

  return (
    <div className="page embedded">
      <div className="seg">
        {RANGES.map((r) => (
          <button key={r.d} className={range === r.d ? 'on' : ''} onClick={() => setRange(r.d)}>
            {r.label}
          </button>
        ))}
      </div>

      <div className="card flush" style={{ marginTop: 0 }}>
        <div className="kpis two">
          <div className="kpi">
            <span className="kpi-ic cyan">
              <Icon name="pouch" size={17} />
            </span>
            <span className="kpi-label">Ø Snus pro Tag</span>
            <span className="kpi-value">{avg === null ? '–' : num(avg, 1)}</span>
            <span className={`kpi-sub ${vsBase !== null && vsBase > 0 ? 'good-t' : ''}`}>{vsBase === null ? 'ab morgen' : `${vsBase >= 0 ? '−' : '+'}${num(Math.abs(vsBase))} % vs. vorher`}</span>
          </div>
          <div className="kpi">
            <span className="kpi-ic plan">
              <Icon name="target" size={17} />
            </span>
            <span className="kpi-label">Tage im Ziel</span>
            <span className="kpi-value">{n ? `${Math.round((hits / n) * 100)} %` : '–'}</span>
            <span className="kpi-sub">
              {hits} von {n} {n === 1 ? 'Tag' : 'Tagen'}
            </span>
          </div>
          <div className="kpi">
            <span className="kpi-ic money">
              <Icon name="wallet" size={17} />
            </span>
            <span className="kpi-label">Gespart</span>
            <span className={`kpi-value ${savedR >= 0 ? 'money' : 'bad-t'}`}>{money(savedR, p.currency)}</span>
            <span className="kpi-sub">{num(Math.max(0, avoidedR))} Snus weniger</span>
          </div>
          <div className="kpi">
            <span className="kpi-ic health">
              <Icon name="bolt" size={17} />
            </span>
            <span className="kpi-label">Nikotin weniger</span>
            <span className="kpi-value">{num((Math.max(0, avoidedR) * p.mg_per_pouch) / 1000, 2)} g</span>
            <span className="kpi-sub">laut Angabe der Dose</span>
          </div>
        </div>
      </div>
      <p className="hint tight" style={{ margin: '8px 6px 0' }}>
        Abgeschlossene Tage im gewählten Zeitraum, verglichen mit deinem Konsum vor dem Start.
      </p>

      <section className="section">
        <div className="section-head">
          <h2>Snus pro Tag</h2>
        </div>
        <div className="card">
          <BarChart data={perDay} refs={refs} steps={steps} unit=" Snus" />
          <div className="legend">
            <span>
              <i className="sw-bar" /> im Limit
            </span>
            <span>
              <i className="sw-miss" /> darüber
            </span>
            <span>
              <i className="sw-target" /> Limit
            </span>
            <span>
              <i className="sw-base" /> vorher
            </span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Geld</h2>
        </div>
        <div className="card">
          <span className="eyebrow">Gespart seit Start, kumuliert</span>
          <LineChart data={savedSeries} area color="var(--good)" />
          <ul className="list" style={{ marginTop: 10 }}>
            <li className="list-row" style={{ padding: '12px 0' }}>
              <span className="lr-main lr-sub">Gespart seit Start</span>
              <span className="lr-value good-t">{money(s.saved, p.currency)}</span>
            </li>
            <li className="list-row" style={{ padding: '12px 0' }}>
              <span className="lr-main lr-sub">Ausgegeben seit Start</span>
              <span className="lr-value">{money(s.spent, p.currency)}</span>
            </li>
            <li className="list-row" style={{ padding: '12px 0' }}>
              <span className="lr-main lr-sub">Hochrechnung pro Jahr*</span>
              <span className="lr-value">{s.yearlySavingsAtCurrentRate === null ? '–' : money(s.yearlySavingsAtCurrentRate, p.currency)}</span>
            </li>
          </ul>
          <p className="hint">* So viel sparst du in einem Jahr, wenn du beim Schnitt der letzten 7 Tage bleibst. Ø {money(s.pricePerPouch, p.currency)} pro Snus.</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Muster</h2>
          <span className="faint small">seit Start</span>
        </div>
        <div className="card">
          <span className="eyebrow">Ø Snus nach Wochentag</span>
          <BarChart data={weekday} color="var(--series-1)" height={140} />
          <ul className="list" style={{ marginTop: 10 }}>
            <li className="list-row" style={{ padding: '12px 0' }}>
              <span className="lr-main lr-sub">Stärkster Tag</span>
              <span className="lr-value">{maxWd === null ? '–' : WD_LONG[maxWd]}</span>
            </li>
            <li className="list-row" style={{ padding: '12px 0' }}>
              <span className="lr-main lr-sub">Häufigste Uhrzeit (30 Tage)</span>
              <span className="lr-value">{peakHour === null ? '–' : `${peakHour}–${peakHour + 1} Uhr`}</span>
            </li>
          </ul>
          <p className="hint tight">Wer seine typischen Momente kennt, kann sie gezielt anders füllen.</p>
        </div>
      </section>
    </div>
  )
}
