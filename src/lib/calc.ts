import type { Checkin, Profile, PouchEvent } from '../types'
import { addDays, dayKey, daysBetween, parseDay } from './date'
import { avgCanPrice } from './price'
import { getPhases, targetFor } from './goals'

export interface Stats {
  today: string
  todayCount: number
  days: string[] // start_date .. heute
  counts: Record<string, number> // Snus je Tag (nur ab Start)
  totalActual: number
  totalExpected: number
  avoided: number
  pricePerPouch: number
  saved: number
  spent: number
  nicotineAvoidedMg: number
  avg7: number | null
  reductionPct: number | null
  yearlySavingsAtCurrentRate: number | null
  lastPouchAt: number | null // ms
  sinceLastMs: number | null
  targetHitDays: number
  bestStreakTarget: number
  currentStreakTarget: number
  hourly: number[] // 24 Werte, letzte 30 Tage
  weekdayAvg: (number | null)[] // So..Sa, ab Start
}

export function computeStats(p: Profile, events: PouchEvent[], now = new Date()): Stats {
  const today = dayKey(now)
  const start = p.start_date <= today ? p.start_date : today
  const days = daysBetween(start, today)
  const counts: Record<string, number> = {}
  for (const d of days) counts[d] = 0
  let lastPouchAt: number | null = null
  const hourly = new Array(24).fill(0)
  const hourlyFrom = addDays(today, -29)
  for (const e of events) {
    const t = new Date(e.taken_at)
    const k = dayKey(t)
    if (k in counts) counts[k]++
    if (lastPouchAt === null || t.getTime() > lastPouchAt) lastPouchAt = t.getTime()
    if (k >= hourlyFrom && k <= today) hourly[t.getHours()]++
  }
  const pricePerPouch = p.pouches_per_can > 0 ? avgCanPrice(p) / p.pouches_per_can : 0
  const totalActual = days.reduce((s, d) => s + counts[d], 0)
  // Heute anteilig: der Ausgangswert gilt für den bisher vergangenen Teil des Tages
  const dayFraction = (now.getHours() * 60 + now.getMinutes()) / 1440
  const totalExpected = p.baseline_per_day * (days.length - 1 + dayFraction)
  const avoided = totalExpected - totalActual
  const saved = avoided * pricePerPouch
  const spent = totalActual * pricePerPouch

  // 7-Tage-Schnitt über abgeschlossene Tage
  const closed = days.filter((d) => d < today).slice(-7)
  const avg7 = closed.length ? closed.reduce((s, d) => s + counts[d], 0) / closed.length : null
  const reductionPct = avg7 !== null && p.baseline_per_day > 0 ? (1 - avg7 / p.baseline_per_day) * 100 : null
  const yearlySavingsAtCurrentRate = avg7 !== null ? (p.baseline_per_day - avg7) * 365 * pricePerPouch : null

  const phases = getPhases(p)
  let targetHitDays = 0
  let best = 0
  let run = 0
  for (const d of days.filter((d) => d < today)) {
    if (counts[d] <= targetFor(phases, d)) {
      targetHitDays++
      run++
      best = Math.max(best, run)
    } else run = 0
  }
  const currentStreakTarget = run

  const wdSum = new Array(7).fill(0)
  const wdN = new Array(7).fill(0)
  for (const d of days.filter((d) => d < today)) {
    const wd = parseDay(d).getDay()
    wdSum[wd] += counts[d]
    wdN[wd]++
  }
  const weekdayAvg = wdSum.map((s, i) => (wdN[i] ? s / wdN[i] : null))

  const startMs = parseDay(start).getTime()
  const sinceRef = lastPouchAt !== null ? Math.max(lastPouchAt, 0) : startMs
  return {
    today,
    todayCount: counts[today] ?? 0,
    days,
    counts,
    totalActual,
    totalExpected,
    avoided,
    pricePerPouch,
    saved,
    spent,
    nicotineAvoidedMg: Math.max(0, avoided) * p.mg_per_pouch,
    avg7,
    reductionPct,
    yearlySavingsAtCurrentRate,
    lastPouchAt,
    sinceLastMs: now.getTime() - sinceRef,
    targetHitDays,
    bestStreakTarget: best,
    currentStreakTarget,
    hourly,
    weekdayAvg,
  }
}

/** Pearson-Korrelation; null bei zu wenigen Datenpunkten oder ohne Streuung */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length
  if (n < 7) return null
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
    syy += (ys[i] - my) ** 2
  }
  if (sxx === 0 || syy === 0) return null
  return sxy / Math.sqrt(sxx * syy)
}

export function correlate(stats: Stats, checkins: Checkin[], field: 'sleep_quality' | 'resting_hr' | 'sleep_hours' | 'craving') {
  const xs: number[] = []
  const ys: number[] = []
  for (const c of checkins) {
    const v = c[field]
    // Schlaf bezieht sich auf die Nacht davor → Snus des Vortags
    const ref = field === 'sleep_quality' || field === 'sleep_hours' ? addDays(c.day, -1) : c.day
    if (v === null || v === undefined || !(ref in stats.counts)) continue
    xs.push(stats.counts[ref])
    ys.push(Number(v))
  }
  return { r: pearson(xs, ys), n: xs.length }
}

export function describeR(r: number): string {
  const a = Math.abs(r)
  const strength = a < 0.1 ? 'kein erkennbarer' : a < 0.3 ? 'schwacher' : a < 0.5 ? 'mittlerer' : 'starker'
  if (a < 0.1) return 'kein erkennbarer Zusammenhang'
  return `${strength} ${r > 0 ? 'positiver' : 'negativer'} Zusammenhang`
}
