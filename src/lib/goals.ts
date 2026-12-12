// Stufenplan, Zielerreichung und Gamification (alles aus den erfassten Snus berechnet)
import type { GoalPhase, Profile, PouchEvent } from '../types'
import { addDays, dayKey, daysBetween, parseDay } from './date'
import type { Stats } from './calc'
import type { IconName } from '../components/Icon'

// ---------------------------------------------------------------- Stufen

export function getPhases(p: Profile): GoalPhase[] {
  const list = (p.goals ?? []).filter((g) => g && typeof g.from === 'string' && Number.isFinite(g.target))
  if (list.length) return [...list].sort((a, b) => a.from.localeCompare(b.from))
  return [{ from: p.start_date, target: p.goal === 'quit' ? 0 : p.target_per_day }]
}

/** Tagesziel (max. Snus) für einen Tag; vor der ersten Stufe gilt die erste Stufe */
export function targetFor(phases: GoalPhase[], day: string): number {
  let t = phases[0]?.target ?? 0
  for (const ph of phases) if (ph.from <= day) t = ph.target
  return t
}

export type Medal = 'gold' | 'silver' | 'bronze' | null
export function medalFor(rate: number | null): Medal {
  if (rate === null) return null
  if (rate >= 0.9) return 'gold'
  if (rate >= 0.75) return 'silver'
  if (rate >= 0.5) return 'bronze'
  return null
}
export const MEDAL_LABEL: Record<Exclude<Medal, null>, string> = { gold: 'Gold', silver: 'Silber', bronze: 'Bronze' }
/** Bonus-XP für eine abgeschlossene Stufe */
export const MEDAL_XP: Record<Exclude<Medal, null>, number> = { gold: 100, silver: 50, bronze: 20 }

export interface PhaseStat {
  index: number
  from: string
  to: string | null // letzter Tag (inkl.), null = offen
  target: number
  status: 'past' | 'current' | 'future'
  closedDays: number
  hits: number
  rate: number | null
  avg: number | null
  medal: Medal
  plannedDays: number | null
  dayNo: number | null // aktueller Tag innerhalb der Stufe
}

export interface DayResult {
  day: string
  count: number
  target: number
  hit: boolean
}

export interface GameState {
  phases: GoalPhase[]
  phaseStats: PhaseStat[]
  currentPhase: PhaseStat | null
  nextPhase: PhaseStat | null
  todayTarget: number
  results: DayResult[] // abgeschlossene Tage ab Start
  yesterday: DayResult | null
  streak: number
  bestStreak: number
  xp: number
  xpYesterday: number
  level: number
  levelName: string
  levelFloor: number
  levelNext: number
  badges: Badge[]
  hitRate7: number | null
  xpByDay: Record<string, number> // abgeschlossene Tage
  todayXp: number // vorläufig, falls der Tag jetzt enden würde
  todayHit: boolean
}

// ---------------------------------------------------------------- Level

const LEVEL_NAMES = ['Einsteiger', 'Durchstarter', 'Fokussiert', 'Willensstark', 'Standhaft', 'Unaufhaltsam', 'Meister', 'Champion', 'Legende']
/** Gesamt-XP, ab der Level L erreicht ist (L = 1, 2, …): 0, 100, 300, 600, 1000, … */
export const levelThreshold = (L: number) => 50 * L * (L - 1)

function levelOf(xp: number) {
  let L = 1
  while (xp >= levelThreshold(L + 1)) L++
  const name = L <= LEVEL_NAMES.length ? LEVEL_NAMES[L - 1] : `${LEVEL_NAMES[LEVEL_NAMES.length - 1]} ${L - LEVEL_NAMES.length + 1}`
  return { level: L, levelName: name, levelFloor: levelThreshold(L), levelNext: levelThreshold(L + 1) }
}

/** XP eines abgeschlossenen Tages */
function dayXp(r: DayResult, streakIncl: number): number {
  if (!r.hit) return 0
  let xp = 10 // Ziel erreicht
  xp += Math.min(10, Math.max(0, Math.floor((r.target - r.count) * 2))) // je Snus unter Ziel +2 (max. 10)
  if (r.count === 0) xp += 5 // snusfreier Tag
  xp += Math.min(10, streakIncl) // Serienbonus
  return xp
}

// ---------------------------------------------------------------- Abzeichen

export interface Badge {
  id: string
  icon: IconName
  title: string
  desc: string
  done: boolean
  progress: number // 0..1
  progressLabel: string
}

function badge(id: string, icon: IconName, title: string, desc: string, value: number, goal: number, unit = ''): Badge {
  const v = Math.max(0, value)
  return { id, icon, title, desc, done: v >= goal, progress: Math.min(1, goal ? v / goal : 0), progressLabel: `${Math.min(Math.floor(v), goal)}${unit} / ${goal}${unit}` }
}

// ---------------------------------------------------------------- Hauptberechnung

export function computeGame(p: Profile, s: Stats, events: PouchEvent[] = [], now = new Date()): GameState {
  const phases = getPhases(p)
  const closed = s.days.filter((d) => d < s.today)
  const results: DayResult[] = closed.map((d) => {
    const target = targetFor(phases, d)
    return { day: d, count: s.counts[d], target, hit: s.counts[d] <= target }
  })

  // Serien + XP
  let streak = 0
  let best = 0
  let xp = 0
  let xpYesterday = 0
  const xpByDay: Record<string, number> = {}
  for (const r of results) {
    streak = r.hit ? streak + 1 : 0
    best = Math.max(best, streak)
    const dx = dayXp(r, streak)
    xpByDay[r.day] = dx
    xp += dx
    if (r.day === addDays(s.today, -1)) xpYesterday = dx
  }

  // Stufen-Statistik
  const phaseStats: PhaseStat[] = phases.map((ph, i) => {
    const next = phases[i + 1]
    const to = next ? addDays(next.from, -1) : null
    const status: PhaseStat['status'] = ph.from > s.today ? 'future' : to !== null && to < s.today ? 'past' : 'current'
    const inPhase = results.filter((r) => r.day >= ph.from && (to === null || r.day <= to))
    const hits = inPhase.filter((r) => r.hit).length
    const rate = inPhase.length ? hits / inPhase.length : null
    const avg = inPhase.length ? inPhase.reduce((a, r) => a + r.count, 0) / inPhase.length : null
    const plannedDays = to ? daysBetween(ph.from, to).length : null
    const dayNo = status === 'current' ? daysBetween(ph.from, s.today).length : null
    return { index: i, from: ph.from, to, target: ph.target, status, closedDays: inPhase.length, hits, rate, avg, medal: status === 'past' ? medalFor(rate) : null, plannedDays, dayNo }
  })
  // Bonus für abgeschlossene Stufen
  for (const ph of phaseStats) if (ph.status === 'past') xp += ph.medal ? MEDAL_XP[ph.medal] : 0

  const currentPhase = phaseStats.find((x) => x.status === 'current') ?? null
  const nextPhase = phaseStats.find((x) => x.status === 'future') ?? null
  const last7 = results.slice(-7)
  const hitRate7 = last7.length ? last7.filter((r) => r.hit).length / last7.length : null

  // Abzeichen
  const totalHits = results.filter((r) => r.hit).length
  const zeroDays = results.filter((r) => r.count === 0).length
  const masteredPhases = phaseStats.filter((x) => x.status === 'past' && (x.medal === 'gold' || x.medal === 'silver')).length
  const gapH = longestGapHours(events.map((e) => new Date(e.taken_at).getTime()), parseDay(p.start_date).getTime(), now.getTime())
  const reduction = s.avg7 !== null && p.baseline_per_day > 0 ? 1 - s.avg7 / p.baseline_per_day : 0
  const todayTarget = targetFor(phases, s.today)
  const reachedZeroPlan = phases.some((ph) => ph.target === 0 && ph.from <= s.today)
  const cur = p.currency
  const badges: Badge[] = [
    badge('first-hit', 'target', 'Volltreffer', 'Erster Tag im Ziel', totalHits, 1),
    badge('streak3', 'flame', 'Am Ball', '3 Tage in Folge im Ziel', best, 3, ' T'),
    badge('streak7', 'bolt', 'Wochensieger', '7 Tage in Folge im Ziel', best, 7, ' T'),
    badge('streak14', 'gem', 'Eiserner Wille', '14 Tage in Folge im Ziel', best, 14, ' T'),
    badge('streak30', 'crown', 'Monatskönig', '30 Tage in Folge im Ziel', best, 30, ' T'),
    badge('phase1', 'stairs', 'Stufe gemeistert', 'Eine Stufe mit Silber oder Gold abgeschlossen', masteredPhases, 1),
    badge('phase3', 'mountain', 'Treppensteiger', 'Drei Stufen mit Silber oder Gold', masteredPhases, 3),
    badge('half', 'trendDown', 'Halbiert', '7-Tage-Schnitt halb so hoch wie vorher', Math.round(reduction * 100), 50, ' %'),
    badge('zero1', 'seedling', 'Snusfreier Tag', 'Ein ganzer Tag ohne Snus', zeroDays, 1),
    badge('zero7', 'tree', 'Sieben Mal frei', 'Sieben snusfreie Tage', zeroDays, 7),
    badge('pause24', 'hourglass', '24-Stunden-Pause', '24 Stunden ohne Snus', gapH, 24, ' h'),
    badge('pause72', 'compass', '72-Stunden-Pause', '72 Stunden ohne Snus', gapH, 72, ' h'),
    badge('save50', 'wallet', `${cur} 50 gespart`, 'Gespartes Geld seit Start', s.saved, 50),
    badge('save200', 'banknote', `${cur} 200 gespart`, 'Gespartes Geld seit Start', s.saved, 200),
    badge('save500', 'bank', `${cur} 500 gespart`, 'Gespartes Geld seit Start', s.saved, 500),
    badge('zeroplan', 'flag', 'Ziel Null', 'Stufenplan bei 0 Snus angekommen', reachedZeroPlan ? 1 : 0, 1),
  ]
  return {
    phases,
    phaseStats,
    currentPhase,
    nextPhase,
    todayTarget,
    results,
    yesterday: results.length && results[results.length - 1].day === addDays(s.today, -1) ? results[results.length - 1] : null,
    streak,
    bestStreak: best,
    xp,
    xpYesterday,
    ...levelOf(xp),
    badges,
    hitRate7,
    xpByDay,
    ...(() => {
      const r: DayResult = { day: s.today, count: s.todayCount, target: todayTarget, hit: s.todayCount <= todayTarget }
      return { todayXp: dayXp(r, r.hit ? streak + 1 : 0), todayHit: r.hit }
    })(),
  }
}

/** Längste Pause zwischen zwei Snus (inkl. bis jetzt), in Stunden */
export function longestGapHours(times: number[], startMs: number, nowMs: number): number {
  const t = [startMs, ...times.filter((x) => x >= startMs).sort((a, b) => a - b), nowMs]
  let best = 0
  for (let i = 1; i < t.length; i++) best = Math.max(best, t[i] - t[i - 1])
  return best / 3600000
}

// ---------------------------------------------------------------- Stufenplan-Assistent

/** Neue Stufen ab `fromDate` einsetzen; frühere (bereits begonnene) Stufen bleiben unverändert */
export function mergePlan(existing: GoalPhase[], fromDate: string, plan: GoalPhase[]): GoalPhase[] {
  const kept = existing.filter((g) => g.from < fromDate)
  return [...kept, ...plan].sort((a, b) => a.from.localeCompare(b.from))
}

export const TEMPOS = [
  { id: 'gentle', label: 'Sanft', weeks: 12 },
  { id: 'normal', label: 'Normal', weeks: 8 },
  { id: 'fast', label: 'Zügig', weeks: 4 },
] as const
export type TempoId = (typeof TEMPOS)[number]['id']

/**
 * Wochenplan mit gleichmässigen, ganzen Schritten von `from` bis `end`.
 * Stufe 1 liegt bereits unter dem Ausgangswert; gleiche Limits in Folge werden zusammengefasst.
 */
export function buildWeeklyPlan({ startDate, from, end, weeks }: { startDate: string; from: number; end: number; weeks: number }): GoalPhase[] {
  const n = Math.max(1, weeks)
  if (from <= end) return [{ from: startDate, target: end }]
  const out: GoalPhase[] = []
  for (let i = 1; i <= n; i++) {
    const prev = out.length ? out[out.length - 1].target : from
    // nie höher als die vorige Stufe; schon die erste Stufe ist eine echte Reduktion
    const target = i === n ? end : Math.max(end, Math.min(prev - (out.length ? 0 : 1), Math.round(from - ((from - end) * i) / n)))
    if (out.length && prev === target) continue
    out.push({ from: addDays(startDate, 7 * (i - 1)), target })
  }
  return out
}

export function fmtDate(key: string): string {
  return parseDay(key).toLocaleDateString('de-CH', { day: 'numeric', month: 'numeric' })
}

export function todayKey() {
  return dayKey(new Date())
}
