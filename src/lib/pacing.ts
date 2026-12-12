// Taktung: verbleibendes Tageslimit gleichmässig bis zum Abend verteilen.
// Grundlage: geplante, zunehmende Abstände wirkten in einer randomisierten Studie besser als
// ungeplantes Reduzieren (Cinciripini 1995, Quelle „cinciripini1995“ in src/health.ts).

export const DAY_END_HOUR = 23

/** Frühester empfohlener Zeitpunkt für den nächsten Snus, oder null, wenn kein Takt nötig/möglich */
export function nextSnusAt(now: Date, left: number, lastTodayMs: number | null): Date | null {
  if (left <= 0) return null
  const end = new Date(now)
  end.setHours(DAY_END_HOUR, 0, 0, 0)
  const base = Math.max(now.getTime(), lastTodayMs ?? now.getTime())
  if (end.getTime() <= base) return null
  const at = new Date(base + (end.getTime() - base) / (left + 1))
  return at.getTime() - now.getTime() > 10 * 60000 ? at : null
}

export const hhmm = (d: Date) => d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })
