// Datenspeicher über die Claude-Artefakt-Datenbank (db + user capability).
// Struktur:
//   t/<userId>                 Profil (Dokument)
//   t/<userId>/days/<YYYY-MM-DD>  ein Dokument pro Tag: { times: ISO[], checkin: {...} }
// Zugriffsregeln (deklariert am Artefakt): beide Nutzer lesen alles, jede Person schreibt
// nur ihre eigenen Daten; nur der Besitzer des Artefakts darf fremde Daten löschen
// (versteckte Funktion „App zurücksetzen“).
import type { BoardEntry, Checkin, Profile, PouchEvent } from '../types'
import { dayKey } from './date'
import type { Store } from './store'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

interface DayDoc {
  times?: string[]
  checkin?: Omit<Checkin, 'user_id' | 'day'> | null
}

function useCap(name: string): Promise<Any | null> {
  const c = (window as Any).claude
  if (!c || typeof c.use !== 'function') return Promise.resolve(null)
  return c.use(name).catch(() => null)
}

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))])
}

function defaultProfile(id: string, isAdmin: boolean): Profile {
  return {
    id,
    display_name: '',
    is_admin: isAdmin,
    goal: 'reduce',
    start_date: dayKey(new Date()),
    baseline_per_day: 10,
    target_per_day: 4,
    price_per_can: 7.2,
    retail_price: 9.9,
    online_price: 4.5,
    retail_share_pct: 50,
    pouches_per_can: 20,
    mg_per_pouch: 8,
    currency: 'CHF',
    consent_at: null,
    onboarded: false,
  }
}

export class ArtifactStore implements Store {
  mode = 'artifact' as const
  private dbP: Promise<Any | null>
  private userP: Promise<Any | null>
  private meP: Promise<string | null>
  private ownerP: Promise<boolean>
  private queue: Promise<unknown> = Promise.resolve()
  private dayCache = new Map<string, { at: number; docs: { id: string; data: DayDoc }[] }>()

  constructor() {
    this.dbP = withTimeout(useCap('db'), 60000, null)
    this.userP = withTimeout(useCap('user'), 60000, null)
    this.meP = this.userP.then(async (u) => (u ? ((await u.id()) as string | null) : null)).catch(() => null)
    this.ownerP = this.userP.then(async (u) => (u ? ((await u.isOwner()) ?? false) : false)).catch(() => false)
  }

  /** Schreibvorgänge nacheinander ausführen (eine Schreiboperation pro Dokument zur Zeit) */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    // Hängt ein früherer Vorgang, blockiert er spätere nach 20 s nicht mehr
    const prev = withTimeout(this.queue, 20000, undefined)
    const run = prev.then(fn, fn)
    this.queue = run.catch(() => undefined)
    return run
  }

  private async db() {
    const db = await this.dbP
    if (!db) throw new Error('Kein Zugriff auf den Datenspeicher. Melde dich bei Claude an und prüfe, ob dir die Seite als Bearbeiter freigegeben wurde.')
    return db
  }

  private async me() {
    const id = await this.meP
    if (!id) throw new Error('Wir erkennen deine Anmeldung nicht. Melde dich bei Claude an.')
    return id
  }

  async currentUserId() {
    return this.meP
  }
  onAuthChange() {
    return () => {}
  }
  async signIn() {}
  async signUp() {
    return { needsConfirmation: false }
  }
  async signOut() {}

  async getProfile(userId: string): Promise<Profile | null> {
    const db = await this.db()
    const me = await this.meP
    const isOwner = await this.ownerP
    const snap = await db.doc(`t/${userId}`).get()
    if (!snap.exists) return userId === me ? defaultProfile(userId, isOwner) : null
    const d = snap.data() as Partial<Profile>
    return { ...defaultProfile(userId, false), ...d, id: userId, is_admin: userId === me ? isOwner : false }
  }

  async updateProfile(p: Partial<Profile> & { id: string }) {
    const db = await this.db()
    const me = await this.me()
    if (p.id !== me) throw new Error('Nur das eigene Profil kann geändert werden.')
    await this.serial(async () => {
      const ref = db.doc(`t/${me}`)
      const snap = await ref.get()
      const base = snap.exists ? { ...(snap.data() as object) } : { ...defaultProfile(me, false) }
      const { id: _id, is_admin: _a, ...rest } = p
      void _id
      void _a
      const next = JSON.parse(JSON.stringify({ ...base, ...rest })) as Record<string, unknown>
      delete next.id
      delete next.is_admin
      await withTimeout(
        ref.set(next).then(() => true),
        15000,
        false,
      ).then((ok) => {
        if (!ok) throw new Error('Zeitüberschreitung beim Speichern. Bitte Verbindung prüfen.')
      })
    })
  }

  async listProfiles(): Promise<Profile[]> {
    const db = await this.db()
    const me = await this.meP
    const isOwner = await this.ownerP
    const q = await db.collection('t').get()
    const list: Profile[] = q.docs.map((s: Any) => ({ ...defaultProfile(s.id, false), ...(s.data() as object), id: s.id, is_admin: s.id === me ? isOwner : false }))
    return list.sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : a.display_name.localeCompare(b.display_name)))
  }

  private async days(userId: string, fresh = false): Promise<{ id: string; data: DayDoc }[]> {
    const hit = this.dayCache.get(userId)
    if (!fresh && hit && Date.now() - hit.at < 1500) return hit.docs
    const db = await this.db()
    const q = await db.collection(`t/${userId}/days`).get()
    const docs: { id: string; data: DayDoc }[] = q.docs.map((s: Any) => ({ id: s.id as string, data: s.data() as DayDoc }))
    this.dayCache.set(userId, { at: Date.now(), docs })
    return docs
  }

  async getEvents(userId: string): Promise<PouchEvent[]> {
    const docs = await this.days(userId, true)
    const out: PouchEvent[] = []
    for (const d of docs) for (const t of d.data.times ?? []) out.push({ id: `${d.id}|${t}`, user_id: userId, taken_at: t })
    return out.sort((a, b) => a.taken_at.localeCompare(b.taken_at))
  }

  async addEvent(atIso: string) {
    const db = await this.db()
    const me = await this.me()
    const day = dayKey(new Date(atIso))
    await this.serial(async () => {
      const ref = db.doc(`t/${me}/days/${day}`)
      const snap = await ref.get()
      const cur: DayDoc = snap.exists ? (snap.data() as DayDoc) : {}
      await ref.set({ ...cur, times: [...(cur.times ?? []), atIso] })
    })
  }

  async deleteEvent(id: string) {
    const db = await this.db()
    const me = await this.me()
    const [day, iso] = id.split('|')
    await this.serial(async () => {
      const ref = db.doc(`t/${me}/days/${day}`)
      const snap = await ref.get()
      if (!snap.exists) return
      const cur = snap.data() as DayDoc
      const times = [...(cur.times ?? [])]
      const i = times.lastIndexOf(iso)
      if (i >= 0) times.splice(i, 1)
      await ref.set({ ...cur, times })
    })
  }

  async getCheckins(userId: string): Promise<Checkin[]> {
    const docs = await this.days(userId)
    return docs
      .filter((d) => d.data.checkin)
      .map((d) => ({ sleep_hours: null, sleep_quality: null, resting_hr: null, craving: null, note: null, ...(d.data.checkin as object), user_id: userId, day: d.id }))
      .sort((a, b) => a.day.localeCompare(b.day))
  }

  async upsertCheckin(c: Omit<Checkin, 'user_id'>) {
    const db = await this.db()
    const me = await this.me()
    await this.serial(async () => {
      const ref = db.doc(`t/${me}/days/${c.day}`)
      const snap = await ref.get()
      const cur: DayDoc = snap.exists ? (snap.data() as DayDoc) : {}
      const { day: _d, ...rest } = c
      void _d
      await ref.set({ ...cur, times: cur.times ?? [], checkin: rest })
    })
  }

  async getBoard(): Promise<BoardEntry[]> {
    const db = await this.db()
    const q = await db.collection('board').get()
    return q.docs.map((s: Any) => ({ ...(s.data() as object), id: s.id }) as BoardEntry)
  }

  async setBoard(e: Omit<BoardEntry, 'id'>) {
    const db = await this.db()
    const me = await this.me()
    await this.serial(() => db.doc(`board/${me}`).set({ ...e }))
  }

  async isOwner() {
    return this.ownerP
  }

  async resetAll(onProgress?: (done: number, total: number) => void) {
    const db = await this.db()
    if (!(await this.ownerP)) throw new Error('Nur der Besitzer der App darf die gesamte App zurücksetzen.')
    await this.serial(async () => {
      const profiles = await db.collection('t').get()
      const board = await db.collection('board').get()
      const ids = new Set<string>([...profiles.docs.map((s: Any) => s.id as string), ...board.docs.map((s: Any) => s.id as string)])
      const me = await this.meP
      if (me) ids.add(me)
      const paths: string[] = []
      for (const id of ids) {
        const days = await db.collection(`t/${id}/days`).get()
        for (const d of days.docs) paths.push(`t/${id}/days/${d.id}`)
      }
      for (const s of profiles.docs) paths.push(`t/${s.id}`)
      for (const s of board.docs) paths.push(`board/${s.id}`)
      let done = 0
      onProgress?.(0, paths.length)
      for (const p of paths) {
        try {
          await db.doc(p).delete()
        } catch (e) {
          throw new Error(`Zurücksetzen abgebrochen nach ${done} von ${paths.length} Einträgen: ${e instanceof Error ? e.message : String(e)}`)
        }
        done++
        onProgress?.(done, paths.length)
      }
    })
    this.dayCache.clear()
  }

  async resetMine() {
    return this.deleteAccount()
  }
  async deleteAccount() {
    const db = await this.db()
    const me = await this.me()
    const docs = await this.days(me, true)
    await this.serial(async () => {
      for (const d of docs) await db.doc(`t/${me}/days/${d.id}`).delete()
      await db.doc(`t/${me}`).delete()
      await db.doc(`board/${me}`).delete()
    })
    this.dayCache.delete(me)
  }
}
