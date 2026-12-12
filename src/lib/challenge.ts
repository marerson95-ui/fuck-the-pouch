// Gegenüberstellung zweier (oder mehrerer) Nutzer für die Challenge
import { computeStats, type Stats } from './calc'
import { addDays, dayKey, parseDay } from './date'
import { computeGame, longestGapHours, type GameState } from './goals'
import type { UserData } from './useUserData'

export const PLAYER_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)']

export interface Player {
  id: string
  name: string
  initial: string
  color: string
  isMe: boolean
  data: UserData
  s: Stats
  g: GameState
  weekPoints: number
  gapH: number
}

export function weekStart(day: string): string {
  return addDays(day, -((parseDay(day).getDay() + 6) % 7))
}

export function weekPointsFor(g: GameState, s: Stats, monday: string, includeToday: boolean): number {
  const sunday = addDays(monday, 6)
  let sum = 0
  for (const [d, xp] of Object.entries(g.xpByDay)) if (d >= monday && d <= sunday) sum += xp
  if (includeToday && s.today >= monday && s.today <= sunday) sum += g.todayXp
  return sum
}

export function buildPlayers(users: UserData[], meId: string, now = new Date()): Player[] {
  const today = dayKey(now)
  const monday = weekStart(today)
  return users.map((u, i) => {
    const s = computeStats(u.profile, u.events, now)
    const g = computeGame(u.profile, s, u.events, now)
    const name = u.profile.display_name?.trim() || (u.profile.id === meId ? 'Ich' : `Spieler ${i + 1}`)
    return {
      id: u.profile.id,
      name,
      initial: name.slice(0, 1).toUpperCase(),
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      isMe: u.profile.id === meId,
      data: u,
      s,
      g,
      weekPoints: weekPointsFor(g, s, monday, true),
      gapH: longestGapHours(
        u.events.map((e) => new Date(e.taken_at).getTime()),
        parseDay(u.profile.start_date).getTime(),
        now.getTime(),
      ),
    }
  })
}

/** Abgeschlossene Wochen, in denen alle Spieler aktiv waren: Siege je Spieler */
export function weekWins(players: Player[], now = new Date()): Record<string, number> {
  const wins: Record<string, number> = Object.fromEntries(players.map((p) => [p.id, 0]))
  if (players.length < 2) return wins
  const today = dayKey(now)
  const latestStart = players.map((p) => p.data.profile.start_date).sort().reverse()[0]
  let mon = weekStart(latestStart)
  const thisMon = weekStart(today)
  let guard = 0
  while (mon < thisMon && guard++ < 260) {
    const pts = players.map((p) => ({ id: p.id, v: weekPointsFor(p.g, p.s, mon, false) }))
    const best = Math.max(...pts.map((x) => x.v))
    const leaders = pts.filter((x) => x.v === best)
    if (best > 0 && leaders.length === 1) wins[leaders[0].id]++
    mon = addDays(mon, 7)
  }
  return wins
}
