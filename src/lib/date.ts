export const DAY_MS = 86_400_000

/** Lokales Datum als YYYY-MM-DD */
export function dayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

/** Alle Tage von a bis b (inklusive) */
export function daysBetween(a: string, b: string): string[] {
  const out: string[] = []
  let k = a
  let guard = 0
  while (k <= b && guard++ < 5000) {
    out.push(k)
    k = addDays(k, 1)
  }
  return out
}

export const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

export function fmtDayShort(key: string): string {
  const d = parseDay(key)
  return `${d.getDate()}.${d.getMonth() + 1}.`
}

export function fmtDuration(ms: number): string {
  if (ms < 0) ms = 0
  const totalMin = Math.floor(ms / 60000)
  const d = Math.floor(totalMin / 1440)
  const h = Math.floor((totalMin % 1440) / 60)
  const m = totalMin % 60
  if (d > 0) return `${d} T ${h} Std`
  if (h > 0) return `${h} Std ${m} Min`
  return `${m} Min`
}
