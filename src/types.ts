export type Goal = 'reduce' | 'quit'

export interface GoalPhase {
  from: string // YYYY-MM-DD, ab diesem Tag gilt das Ziel
  target: number // max. Snus pro Tag
}

export interface Profile {
  id: string
  display_name: string
  is_admin: boolean
  /** Cloud: vom Besitzer freigeschaltet */
  approved?: boolean
  goal: Goal
  start_date: string // YYYY-MM-DD
  baseline_per_day: number
  target_per_day: number
  price_per_can: number
  retail_price?: number
  online_price?: number
  retail_share_pct?: number
  pouches_per_can: number
  mg_per_pouch: number
  product?: string
  currency: string
  consent_at: string | null
  onboarded?: boolean
  goals?: GoalPhase[]
}

export interface BoardEntry {
  id: string
  name: string
  level: number
  xp: number
  streak: number
  bestStreak: number
  rate7: number | null
  updated: string
}

export interface PouchEvent {
  id: string
  user_id: string
  taken_at: string // ISO
}

export interface Checkin {
  user_id: string
  day: string // YYYY-MM-DD
  sleep_hours: number | null
  sleep_quality: number | null
  resting_hr: number | null
  craving: number | null
  note: string | null
}
