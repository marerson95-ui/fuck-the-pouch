import type { Profile } from '../types'

export const DEFAULT_RETAIL = 9.9
export const DEFAULT_ONLINE = 4.5

/** Durchschnittspreis pro Dose aus Anteil Detailhandel / Online (gewichtetes Mittel) */
export function avgCanPrice(p: Profile): number {
  if (p.retail_share_pct === undefined || p.retail_share_pct === null) return p.price_per_can
  const share = Math.min(100, Math.max(0, p.retail_share_pct)) / 100
  const retail = p.retail_price ?? DEFAULT_RETAIL
  const online = p.online_price ?? DEFAULT_ONLINE
  return share * retail + (1 - share) * online
}
