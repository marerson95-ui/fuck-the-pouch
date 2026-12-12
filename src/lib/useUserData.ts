import { useCallback, useEffect, useState } from 'react'
import type { Checkin, Profile, PouchEvent } from '../types'
import type { Store } from './store'

export interface UserData {
  profile: Profile
  events: PouchEvent[]
  checkins: Checkin[]
}

export function useUserData(store: Store, userId: string | null) {
  const [data, setData] = useState<UserData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(async () => {
    if (!userId) return
    try {
      const [profile, events, checkins] = await Promise.all([store.getProfile(userId), store.getEvents(userId), store.getCheckins(userId)])
      if (!profile) throw new Error('Profil nicht gefunden. Wurde das Datenbankschema eingerichtet?')
      setData({ profile, events, checkins })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [store, userId])
  useEffect(() => {
    setData(null)
    void reload()
  }, [reload])
  return { data, error, reload, setData }
}

/** Daten aller Nutzer (für die Challenge), stabil nach Id sortiert */
export function useAllUsers(store: Store, meId: string | null, refreshKey: unknown) {
  const [users, setUsers] = useState<UserData[] | null>(null)
  useEffect(() => {
    if (!meId) return
    let alive = true
    ;(async () => {
      try {
        const profiles = (await store.listProfiles()).filter((p) => p.onboarded || p.id === meId)
        const out: UserData[] = []
        for (const p of profiles) {
          const [events, checkins] = await Promise.all([store.getEvents(p.id), store.getCheckins(p.id)])
          out.push({ profile: p, events, checkins })
        }
        out.sort((a, b) => a.profile.id.localeCompare(b.profile.id))
        if (alive) setUsers(out)
      } catch {
        if (alive) setUsers((u) => u ?? [])
      }
    })()
    return () => {
      alive = false
    }
  }, [store, meId, refreshKey])
  return users
}
