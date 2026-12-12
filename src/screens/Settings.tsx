import { useEffect, useRef, useState } from 'react'
import type { Store } from '../lib/store'
import type { UserData } from '../lib/useUserData'
import type { Profile } from '../types'
import { addDays, dayKey } from '../lib/date'
import { DEFAULT_ONLINE, DEFAULT_RETAIL, avgCanPrice } from '../lib/price'
import { money } from '../lib/format'
import { VELO, VELO_PER_CAN } from '../lib/products'
import { NumField, OTHER, ProductPicker, Req } from '../components/Fields'
import { Icon, type IconName } from '../components/Icon'

type Draft = Omit<Profile, 'baseline_per_day' | 'pouches_per_can' | 'mg_per_pouch' | 'retail_price' | 'online_price'> & {
  baseline_per_day: number | null
  pouches_per_can: number | null
  mg_per_pouch: number | null
  retail_price: number | null
  online_price: number | null
}

function draftValid(p: Draft): boolean {
  return (
    p.display_name.trim().length > 0 &&
    !!p.start_date &&
    p.baseline_per_day !== null &&
    p.baseline_per_day > 0 &&
    p.pouches_per_can !== null &&
    p.pouches_per_can > 0 &&
    p.mg_per_pouch !== null &&
    p.retail_price !== null &&
    p.retail_price > 0 &&
    p.online_price !== null &&
    p.online_price > 0
  )
}

function toProfile(p: Draft): Profile {
  const out: Profile = {
    ...p,
    display_name: p.display_name.trim(),
    currency: 'CHF',
    baseline_per_day: p.baseline_per_day ?? 0,
    pouches_per_can: p.pouches_per_can ?? 0,
    mg_per_pouch: p.mg_per_pouch ?? 0,
    retail_price: p.retail_price ?? 0,
    online_price: p.online_price ?? 0,
  }
  out.price_per_can = Math.round(avgCanPrice(out) * 100) / 100
  return out
}

export function ProfileForm({ profile, onSave, submitLabel = 'Speichern', autoSave = false }: { profile: Profile; onSave: (p: Profile) => Promise<void>; submitLabel?: string; autoSave?: boolean }) {
  const [p, setP] = useState<Draft>(() => ({
    ...profile,
    currency: 'CHF',
    pouches_per_can: VELO.some((v) => v.name === profile.product) ? VELO_PER_CAN : profile.pouches_per_can,
    retail_price: profile.retail_price ?? DEFAULT_RETAIL,
    online_price: profile.online_price ?? DEFAULT_ONLINE,
  }))
  const [productSel, setProductSel] = useState<string | null>(() => (VELO.some((v) => v.name === profile.product) ? profile.product! : OTHER))
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveErr, setSaveErr] = useState<string | null>(null)
  const valid = draftValid(p)

  // Automatisch speichern: kurz nach jeder Änderung und spätestens beim Verlassen des Reiters (nur wenn alle Pflichtfelder gültig)
  const pending = useRef<Draft | null>(null)
  const first = useRef(true)
  const saveRef = useRef(onSave)
  saveRef.current = onSave
  const doSave = async (val: Draft) => {
    pending.current = null
    if (!draftValid(val)) return
    setBusy(true)
    setSaveErr(null)
    try {
      await saveRef.current(toProfile(val))
      setSaved(true)
    } catch (e) {
      setSaved(false)
      setSaveErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!autoSave) return
    if (first.current) {
      first.current = false
      return
    }
    if (!draftValid(p)) {
      pending.current = null
      return
    }
    pending.current = p
    const t = setTimeout(() => pending.current && void doSave(pending.current), 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, autoSave])
  useEffect(
    () => () => {
      if (pending.current && draftValid(pending.current)) void saveRef.current(toProfile(pending.current)).catch(() => undefined)
    },
    [],
  )
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setSaved(false)
    setP((o) => ({ ...o, [k]: v }))
  }
  const share = Math.round(p.retail_share_pct ?? 50)
  const preview = toProfile(p)
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault()
        await doSave(p)
      }}
    >
      <div className="group">
        <div className="group-title">Persönlich</div>
        <div className="card">
          <label>
            <span>
              Name <Req />
            </span>
            <input value={p.display_name} onChange={(e) => set('display_name', e.target.value)} maxLength={24} className={!p.display_name.trim() ? 'invalid' : ''} />
          </label>
        </div>
      </div>

      <div className="group">
        <div className="group-title">Ausgangslage</div>
        <div className="card">
          <label>
            <span>
              Startdatum <Req />
            </span>
            <input type="date" value={p.start_date} max={dayKey(new Date())} onChange={(e) => set('start_date', e.target.value)} className={!p.start_date ? 'invalid' : ''} />
          </label>
          <label>
            <span>
              Anzahl Snus pro Tag beim Start der Challenge <Req />
            </span>
            <NumField value={p.baseline_per_day} onChange={(n) => set('baseline_per_day', n)} invalid={!(p.baseline_per_day && p.baseline_per_day > 0)} />
          </label>
          <p className="hint tight">Dein Konsum vor dem Start. Daraus berechnet die App, wie viel Geld und Nikotin du sparst.</p>
        </div>
      </div>

      <div className="group">
        <div className="group-title">Produkt</div>
        <div className="card">
          <ProductPicker
            product={productSel}
            mg={p.mg_per_pouch}
            perCan={p.pouches_per_can}
            showErrors
            onChange={(prod, mg, perCan) => {
              setProductSel(prod)
              setSaved(false)
              setP((o) => ({ ...o, product: prod && prod !== OTHER ? prod : '', mg_per_pouch: mg, pouches_per_can: perCan }))
            }}
          />
        </div>
      </div>

      <div className="group">
        <div className="group-title">Preis pro Dose</div>
        <div className="card">
          <div className="grid2">
            <label>
              <span>
                Kiosk (CHF) <Req />
              </span>
              <NumField money value={p.retail_price} onChange={(n) => set('retail_price', n)} invalid={!(p.retail_price && p.retail_price > 0)} />
            </label>
            <label>
              <span>
                Online (CHF) <Req />
              </span>
              <NumField money value={p.online_price} onChange={(n) => set('online_price', n)} invalid={!(p.online_price && p.online_price > 0)} />
            </label>
          </div>
          <div className="field" style={{ marginTop: 16 }}>
            <span>Gekauft in den letzten 12 Monaten</span>
            <span className="share-val">
              {share} % Kiosk · {100 - share} % online
            </span>
            <input type="range" min={0} max={100} step={5} value={share} onChange={(e) => set('retail_share_pct', Number(e.target.value))} />
            <div className="share-ends">
              <span>nur online</span>
              <span>nur Kiosk</span>
            </div>
          </div>
          {valid && (
            <div className="price-result">
              Dein Ø Preis pro Dose <b>{money(avgCanPrice(preview), 'CHF')}</b>
            </div>
          )}
        </div>
      </div>

      {saveErr && <p className="note error">Speichern fehlgeschlagen: {saveErr}</p>}
      {autoSave ? (
        <p className={`autosave ${saveErr || !valid ? 'err' : ''}`}>
          {!valid ? 'Bitte alle Pflichtfelder (*) ausfüllen, dann wird gespeichert.' : busy ? 'Speichert …' : saveErr ? 'Nicht gespeichert' : saved ? 'Gespeichert' : 'Änderungen werden automatisch gespeichert.'}
        </p>
      ) : (
        <button className="btn primary" disabled={busy || !valid}>
          {busy ? 'Speichern …' : saved ? 'Gespeichert' : submitLabel}
        </button>
      )}
    </form>
  )
}

function csvEscape(v: unknown) {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function download(name: string, text: string) {
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export function buildCsv(d: UserData) {
  const rows = [['typ', 'zeitpunkt_oder_tag', 'schlaf_std', 'schlaf_qualitaet_1_5', 'ruhepuls', 'verlangen_0_10', 'notiz']]
  for (const e of d.events) rows.push(['snus', new Date(e.taken_at).toLocaleString('de-CH'), '', '', '', '', ''])
  for (const c of d.checkins) rows.push(['befinden', c.day, String(c.sleep_hours ?? ''), String(c.sleep_quality ?? ''), String(c.resting_hr ?? ''), String(c.craving ?? ''), c.note ?? ''])
  return rows.map((r) => r.map(csvEscape).join(';')).join('\n')
}

export function exportCsv(d: UserData) {
  download(`stop-snus-${d.profile.display_name || 'export'}-${dayKey(new Date())}.csv`, buildCsv(d))
}

async function seedDemo(store: Store, profile: Profile) {
  // Simulierte Beispieldaten für die Vorschau im Demo-Modus
  const start = addDays(dayKey(new Date()), -27)
  await store.updateProfile({ ...profile, start_date: start, goal: 'reduce', baseline_per_day: 12, target_per_day: 4, goals: [10, 8, 6, 4, 2].map((t, i) => ({ from: addDays(start, i * 7), target: t })) })
  for (let i = 0; i < 27; i++) {
    const day = addDays(start, i)
    const n = Math.max(0, Math.round(12 - i * 0.33 + (Math.random() * 3 - 1.5)))
    for (let k = 0; k < n; k++) {
      const [y, m, d] = day.split('-').map(Number)
      const h = 7 + Math.floor(Math.random() * 16)
      await store.addEvent(new Date(y, m - 1, d, h, Math.floor(Math.random() * 60)).toISOString())
    }
    await store.upsertCheckin({
      day,
      sleep_hours: Math.round((6.4 + i * 0.03 + Math.random()) * 2) / 2,
      sleep_quality: Math.min(5, Math.max(1, Math.round(2.6 + i * 0.05 + Math.random() - 0.5))),
      resting_hr: Math.round(68 - i * 0.1 + Math.random() * 4 - 2),
      craving: Math.max(0, Math.min(10, Math.round(7 - i * 0.18 + Math.random() * 2 - 1))),
      note: null,
    })
  }
}

const PRIVACY: { icon: IconName; title: string; text: string }[] = [
  { icon: 'pin', title: 'Gespeichert in Zürich', text: 'Datenbank von Supabase in der Schweiz.' },
  { icon: 'lock', title: 'Verschlüsselt', text: 'Bei der Übertragung (TLS) und bei der Speicherung (AES-256). Passwörter nur als Hash.' },
  { icon: 'shield', title: 'Zertifiziert', text: 'Supabase: SOC 2 Typ 2, ISO 27001, DSGVO-konform.' },
  { icon: 'users', title: 'Nur ihr zwei', text: 'Nur freigeschaltete Konten sehen Daten. Ändern kann jede Person nur ihre eigenen.' },
  { icon: 'eyeOff', title: 'Kein Tracking', text: 'Keine Werbung, keine Analyse-Tools, kein Verkauf von Daten.' },
]

export function Settings({ store, data, reload, onSignOut }: { store: Store; data: UserData; reload: () => Promise<void>; onSignOut: () => void }) {
  const [seeding, setSeeding] = useState(false)
  const art = store.mode === 'artifact'
  const p = data.profile
  return (
    <div className="page">
      <header className="profile-head">
        <span className="avatar">{(p.display_name || '?').slice(0, 1).toUpperCase()}</span>
        <div>
          <h1>{p.display_name || 'Profil'}</h1>
          <p className="small muted">Dabei seit {new Date(p.start_date).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
      </header>

      <ProfileForm
        profile={p}
        autoSave
        onSave={async (np) => {
          await store.updateProfile(np)
          await reload()
        }}
      />

      <div className="group">
        <div className="group-title">Datenschutz</div>
        <div className="card flush">
          <ul className="list">
            {PRIVACY.map((x) => (
              <li key={x.title} className="list-row">
                <span className="lr-icon">
                  <Icon name={x.icon} size={17} />
                </span>
                <div className="lr-main">
                  <span className="lr-title">{x.title}</span>
                  <span className="lr-sub">{x.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        {art && <p className="hint tight" style={{ margin: '8px 6px 0' }}>Vorschau: Testdaten liegen hier bei Claude (Anthropic). Die Angaben gelten für die echte App.</p>}
      </div>

      {(store.mode === 'demo' || !art) && (
        <div className="group">
          <div className="group-title">Konto</div>
          <div className="card flush">
            {store.mode === 'demo' && (
              <button
                className="list-row"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true)
                  await seedDemo(store, p)
                  await reload()
                  setSeeding(false)
                }}
              >
                <span className="lr-icon">
                  <Icon name="sparkle" size={17} />
                </span>
                <span className="lr-main lr-title">{seeding ? 'Erzeuge …' : 'Beispieldaten erzeugen (Demo)'}</span>
              </button>
            )}
            {!art && (
              <button className="list-row" onClick={onSignOut}>
                <span className="lr-icon">
                  <Icon name="logout" size={17} />
                </span>
                <span className="lr-main lr-title">Abmelden</span>
                <Icon name="chevronRight" size={18} className="lr-chev" />
              </button>
            )}
          </div>
        </div>
      )}

      <p className="footer">Fuck the Pouch{art ? ' · Vorschau' : ''}</p>
    </div>
  )
}
