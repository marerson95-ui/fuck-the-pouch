import { safeStorage } from './safeStorage'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { BoardEntry, Checkin, Profile, PouchEvent } from '../types'
import { dayKey } from './date'
import { ArtifactStore } from './artifactStore'

declare global {
  interface Window {
    STOP_SNUS_CONFIG?: { supabaseUrl?: string; supabaseAnonKey?: string }
  }
}

export interface Store {
  mode: 'cloud' | 'demo' | 'artifact'
  currentUserId(): Promise<string | null>
  onAuthChange(cb: () => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string, name: string): Promise<{ needsConfirmation: boolean }>
  signOut(): Promise<void>
  getProfile(userId: string): Promise<Profile | null>
  updateProfile(p: Partial<Profile> & { id: string }): Promise<void>
  listProfiles(): Promise<Profile[]>
  getEvents(userId: string): Promise<PouchEvent[]>
  addEvent(atIso: string): Promise<void>
  deleteEvent(id: string): Promise<void>
  getCheckins(userId: string): Promise<Checkin[]>
  upsertCheckin(c: Omit<Checkin, 'user_id'>): Promise<void>
  deleteAccount(): Promise<void>
  /** Darf diese Person die gesamte App zurücksetzen? (Artefakt: nur Besitzer) */
  isOwner(): Promise<boolean>
  /** Löscht die Daten aller Nutzer. onProgress(erledigt, total) */
  resetAll(onProgress?: (done: number, total: number) => void): Promise<void>
  /** Löscht nur die eigenen Daten (Profil startet neu mit dem Einstieg). */
  resetMine(): Promise<void>
  getBoard(): Promise<BoardEntry[]>
  setBoard(e: Omit<BoardEntry, 'id'>): Promise<void>
}

// ---------------------------------------------------------------- Cloud (Supabase)

class CloudStore implements Store {
  mode = 'cloud' as const
  private sb: SupabaseClient
  constructor(url: string, key: string) {
    this.sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  }
  async currentUserId() {
    const { data } = await this.sb.auth.getSession()
    return data.session?.user.id ?? null
  }
  onAuthChange(cb: () => void) {
    const { data } = this.sb.auth.onAuthStateChange(() => cb())
    return () => data.subscription.unsubscribe()
  }
  async signIn(email: string, password: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email, password })
    if (error) throw new Error(translateAuthError(error.message))
  }
  async signUp(email: string, password: string, name: string) {
    const { data, error } = await this.sb.auth.signUp({ email, password, options: { data: { display_name: name } } })
    if (error) throw new Error(translateAuthError(error.message))
    return { needsConfirmation: !data.session }
  }
  async signOut() {
    await this.sb.auth.signOut()
  }
  async getProfile(userId: string) {
    const { data, error } = await this.sb.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (error) throw dbError(error)
    return (data as Profile) ?? null
  }
  async updateProfile(p: Partial<Profile> & { id: string }) {
    const { id, is_admin: _ignored, approved: _ignored2, ...rest } = p
    void _ignored
    void _ignored2
    const row: Record<string, unknown> = { ...rest }
    delete row.created_at
    // Fehlt eine Spalte in der Datenbank (z. B. nach App-Update ohne Schema-Update),
    // speichern wir den Rest trotzdem, statt den Nutzer zu blockieren.
    for (let i = 0; i < 5; i++) {
      const { error } = await this.sb.from('profiles').update(row).eq('id', id)
      if (!error) return
      const missing = /could not find the '([^']+)' column/i.exec(error.message)?.[1]
      if (error.code === 'PGRST204' && missing && missing in row) {
        console.warn('Spalte fehlt in der Datenbank, wird übersprungen:', missing)
        delete row[missing]
        continue
      }
      throw dbError(error)
    }
  }
  async listProfiles() {
    const { data, error } = await this.sb.from('profiles').select('*').order('created_at')
    if (error) throw dbError(error)
    return (data ?? []) as Profile[]
  }
  async getEvents(userId: string) {
    // Paginiert, damit auch nach Monaten alle Einträge geladen werden
    const all: PouchEvent[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await this.sb
        .from('pouch_events')
        .select('id,user_id,taken_at')
        .eq('user_id', userId)
        .order('taken_at')
        .range(from, from + 999)
      if (error) throw dbError(error)
      all.push(...(data ?? []).map((e) => ({ ...e, id: String(e.id) })))
      if (!data || data.length < 1000) break
    }
    return all
  }
  async addEvent(atIso: string) {
    const { error } = await this.sb.from('pouch_events').insert({ taken_at: atIso })
    if (error) throw dbError(error)
  }
  async deleteEvent(id: string) {
    const { error } = await this.sb.from('pouch_events').delete().eq('id', Number(id))
    if (error) throw dbError(error)
  }
  async getCheckins(userId: string) {
    const { data, error } = await this.sb.from('checkins').select('*').eq('user_id', userId).order('day')
    if (error) throw dbError(error)
    return (data ?? []) as Checkin[]
  }
  async upsertCheckin(c: Omit<Checkin, 'user_id'>) {
    const uid = await this.currentUserId()
    const { error } = await this.sb.from('checkins').upsert({ ...c, user_id: uid }, { onConflict: 'user_id,day' })
    if (error) throw dbError(error)
  }
  async getBoard() {
    return [] as BoardEntry[]
  }
  async setBoard() {}
  async isOwner() {
    const uid = await this.currentUserId()
    if (!uid) return false
    const p = await this.getProfile(uid)
    return !!p?.is_admin
  }
  async resetAll(onProgress?: (done: number, total: number) => void) {
    onProgress?.(0, 1)
    const { error } = await this.sb.rpc('reset_all_data')
    if (error) throw dbError(error)
    onProgress?.(1, 1)
  }
  async resetMine() {
    const { error } = await this.sb.rpc('reset_my_data')
    if (error) throw dbError(error)
  }
  async deleteAccount() {
    const { error } = await this.sb.rpc('delete_my_account')
    if (error) throw dbError(error)
    await this.sb.auth.signOut()
  }
}

/** Supabase-Fehler sind keine Error-Objekte; ohne Umwandlung erscheint „[object Object]“. */
function dbError(e: { message?: string; code?: string } | null | undefined): Error {
  const msg = e?.message || 'Unbekannter Fehler'
  if (/permission denied|row-level security/i.test(msg)) return new Error('Keine Berechtigung. Bist du schon freigeschaltet?')
  if (/failed to fetch|network/i.test(msg)) return new Error('Keine Verbindung. Prüf dein Internet und versuch es nochmal.')
  return new Error(`Speichern hat nicht geklappt: ${msg}`)
}

function translateAuthError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'E-Mail oder Passwort ist falsch.'
  if (m.includes('email not confirmed')) return 'Bitte bestätige zuerst deine E-Mail-Adresse.'
  if (m.includes('already registered')) return 'Diese E-Mail-Adresse ist bereits registriert.'
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Neue Registrierungen sind deaktiviert.'
  if (m.includes('password')) return 'Das Passwort muss mindestens 6 Zeichen lang sein.'
  return msg
}

// ---------------------------------------------------------------- Demo (nur dieses Gerät)

const LS = 'stopsnus.demo.v1'
interface DemoData {
  signedIn: boolean
  profile: Profile
  events: PouchEvent[]
  checkins: Checkin[]
  nextId: number
}

function defaultProfile(): Profile {
  return {
    id: 'demo',
    display_name: 'Demo',
    is_admin: true,
    goal: 'reduce',
    start_date: dayKey(new Date()),
    baseline_per_day: 12,
    target_per_day: 4,
    price_per_can: 7.2,
    retail_price: 9.9,
    online_price: 4.5,
    retail_share_pct: 50,
    pouches_per_can: 20,
    mg_per_pouch: 8,
    currency: 'CHF',
    consent_at: null,
  }
}

class DemoStore implements Store {
  mode = 'demo' as const
  private listeners = new Set<() => void>()
  private load(): DemoData {
    const raw = safeStorage.get(LS)
    if (raw) return JSON.parse(raw) as DemoData
    return { signedIn: false, profile: defaultProfile(), events: [], checkins: [], nextId: 1 }
  }
  private save(d: DemoData) {
    safeStorage.set(LS, JSON.stringify(d))
  }
  async currentUserId() {
    return this.load().signedIn ? 'demo' : null
  }
  onAuthChange(cb: () => void) {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }
  private emit() {
    this.listeners.forEach((l) => l())
  }
  async signIn() {
    const d = this.load()
    d.signedIn = true
    this.save(d)
    this.emit()
  }
  async signUp(_e: string, _p: string, name: string) {
    const d = this.load()
    d.signedIn = true
    d.profile.display_name = name || 'Demo'
    this.save(d)
    this.emit()
    return { needsConfirmation: false }
  }
  async signOut() {
    const d = this.load()
    d.signedIn = false
    this.save(d)
    this.emit()
  }
  async getProfile() {
    return this.load().profile
  }
  async updateProfile(p: Partial<Profile>) {
    const d = this.load()
    d.profile = { ...d.profile, ...p, id: 'demo', is_admin: true }
    this.save(d)
  }
  async listProfiles() {
    return [this.load().profile]
  }
  async getEvents() {
    return [...this.load().events].sort((a, b) => a.taken_at.localeCompare(b.taken_at))
  }
  async addEvent(atIso: string) {
    const d = this.load()
    d.events.push({ id: String(d.nextId++), user_id: 'demo', taken_at: atIso })
    this.save(d)
  }
  async deleteEvent(id: string) {
    const d = this.load()
    d.events = d.events.filter((e) => e.id !== id)
    this.save(d)
  }
  async getCheckins() {
    return this.load().checkins
  }
  async upsertCheckin(c: Omit<Checkin, 'user_id'>) {
    const d = this.load()
    d.checkins = d.checkins.filter((x) => x.day !== c.day)
    d.checkins.push({ ...c, user_id: 'demo' })
    d.checkins.sort((a, b) => a.day.localeCompare(b.day))
    this.save(d)
  }
  async getBoard() {
    const raw = safeStorage.get(LS + '.board')
    return raw ? [JSON.parse(raw) as BoardEntry] : []
  }
  async setBoard(e: Omit<BoardEntry, 'id'>) {
    safeStorage.set(LS + '.board', JSON.stringify({ ...e, id: 'demo' }))
  }
  async deleteAccount() {
    safeStorage.remove(LS)
    this.emit()
  }
  async isOwner() {
    return true
  }
  async resetMine() {
    return this.deleteAccount()
  }
  async resetAll(onProgress?: (done: number, total: number) => void) {
    onProgress?.(0, 1)
    safeStorage.remove(LS)
    safeStorage.remove(LS + '.board')
    onProgress?.(1, 1)
    this.emit()
  }
}

export function createStore(): Store {
  if (import.meta.env.VITE_TARGET === 'artifact') return new ArtifactStore()
  const cfg = window.STOP_SNUS_CONFIG
  if (cfg?.supabaseUrl && cfg?.supabaseAnonKey) return new CloudStore(cfg.supabaseUrl, cfg.supabaseAnonKey)
  return new DemoStore()
}
