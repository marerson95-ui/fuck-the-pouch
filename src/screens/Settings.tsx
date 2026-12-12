import { useEffect, useRef, useState } from 'react'
import type { Store } from '../lib/store'
import type { UserData } from '../lib/useUserData'
import type { Profile } from '../types'
import { addDays, dayKey } from '../lib/date'
import { DEFAULT_ONLINE, DEFAULT_RETAIL, avgCanPrice } from '../lib/price'
import { money } from '../lib/format'
import { VELO, VELO_PER_CAN } from '../lib/products'
import { NumField, OTHER, ProductPicker, Req } from '../components/Fields'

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
      className="card glass form"
      onSubmit={async (e) => {
        e.preventDefault()
        await doSave(p)
      }}
    >
      <label>
        <span>
          Name <Req />
        </span>
        <input value={p.display_name} onChange={(e) => set('display_name', e.target.value)} maxLength={24} className={!p.display_name.trim() ? 'invalid' : ''} />
      </label>
      <label>
        <span>
          Startdatum <Req />
        </span>
        <input type="date" value={p.start_date} max={dayKey(new Date())} onChange={(e) => set('start_date', e.target.value)} className={!p.start_date ? 'invalid' : ''} />
      </label>
      <label>
        <span>
          Bisher Snus pro Tag <Req />
        </span>
        <NumField value={p.baseline_per_day} onChange={(n) => set('baseline_per_day', n)} invalid={!(p.baseline_per_day && p.baseline_per_day > 0)} />
      </label>
      <div className="price-box">
        <span className="price-title">Produkt & Nikotin</span>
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
      <div className="price-box">
        <span className="price-title">Preis pro Dose</span>
        <div className="grid2">
          <label>
            <span>
              Kiosk / Detailhandel (CHF) <Req />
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
        <div className="field">
          <span>
            Gekauft in den letzten 12 Monaten: <b>{share} % Kiosk</b> · {100 - share} % online
          </span>
          <input type="range" min={0} max={100} step={5} value={share} onChange={(e) => set('retail_share_pct', Number(e.target.value))} />
          <div className="share-ends">
            <span>📦 nur online</span>
            <span>nur Kiosk 🏪</span>
          </div>
        </div>
        {valid && (
          <div className="price-result">
            Dein Ø Preis pro Dose <b>{money(avgCanPrice(preview), 'CHF')}</b>
            <span>
              = {share} % × {money(preview.retail_price ?? 0, 'CHF')} + {100 - share} % × {money(preview.online_price ?? 0, 'CHF')}
            </span>
          </div>
        )}
      </div>
      <p className="hint">Der Ausgangswert ist dein Konsum vor dem Start; daraus rechnet die App gespartes Geld und vermiedene Snus aus. Deine Tagesziele legst du im Stufenplan unter „Ziele“ fest.</p>
      <p className="req-legend">
        <span className="req">*</span> Pflichtfeld
      </p>
      {saveErr && <p className="note error">Speichern fehlgeschlagen: {saveErr}</p>}
      {autoSave ? (
        <p className={`autosave ${saveErr || !valid ? 'err' : ''}`}>
          {!valid ? 'Füll bitte alle Pflichtfelder aus, dann speichern wir' : busy ? 'Speichert …' : saveErr ? 'Nicht gespeichert' : saved ? '✓ Änderungen gespeichert' : 'Änderungen werden automatisch gespeichert'}
        </p>
      ) : (
        <button className="btn primary" disabled={busy || !valid}>
          {busy ? 'Speichern …' : saved ? '✓ Gespeichert' : submitLabel}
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

export function Settings({ store, data, reload, onSignOut }: { store: Store; data: UserData; reload: () => Promise<void>; onSignOut: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [seeding, setSeeding] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const art = store.mode === 'artifact'
  return (
    <div className="page">
      <h1>Profil</h1>
      <ProfileForm
        profile={data.profile}
        autoSave
        onSave={async (p) => {
          await store.updateProfile(p)
          await reload()
        }}
      />
      {err && <p className="note error">{err}</p>}

      <div className="card glass">
        <h3>App auf dem Startbildschirm</h3>
        <p className="muted">
          <b>iPhone (Safari):</b> {art ? 'Link dieser Seite in Safari öffnen, angemeldet bei Claude, dann ' : ''}Teilen-Symbol → „Zum Home-Bildschirm“.
          <br />
          <b>Android (Chrome):</b> Menü ⋮ → „Zum Startbildschirm hinzufügen“.
        </p>
      </div>

      <div className="card glass">
        <h3>Deine Daten</h3>
        <p className="muted">
          Dein Profil und deine Einträge kannst nur du ändern. Deine Auswertungen sieht dein Challenge-Partner, sonst wär’s ja keine Challenge. Der Besitzer der App kann die gesamte App zurücksetzen und dabei alle Daten löschen.
        </p>
        {art ? (
          <button
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(buildCsv(data))
                setCopied('✓ Kopiert – z. B. in Excel oder eine Notiz einfügen')
              } catch {
                setCopied('Dein Browser hat das Kopieren blockiert.')
              }
            }}
          >
            {copied ?? 'Daten kopieren (CSV für Excel)'}
          </button>
        ) : (
          <button className="btn" onClick={() => exportCsv(data)}>
            Daten exportieren (CSV)
          </button>
        )}
        {store.mode === 'demo' && (
          <button
            className="btn"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true)
              await seedDemo(store, data.profile)
              await reload()
              setSeeding(false)
            }}
          >
            {seeding ? 'Erzeuge …' : 'Simulierte Beispieldaten erzeugen (nur Demo)'}
          </button>
        )}
        {!art && (
          <button className="btn" onClick={onSignOut}>
            Abmelden
          </button>
        )}
      </div>

      <div className="card glass danger">
        <h3>{art ? 'Meine Daten löschen' : 'Konto löschen'}</h3>
        <p className="muted">{art ? 'Löscht dein Profil und alle Einträge endgültig. Kein Zurück, kein Undo.' : 'Löscht dein Konto und alle Einträge endgültig.'}  Zur Bestätigung „LÖSCHEN“ eintippen.</p>
        <input value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} placeholder="LÖSCHEN" />
        <button
          className="btn danger"
          disabled={confirmDelete !== 'LÖSCHEN'}
          onClick={async () => {
            try {
              await store.deleteAccount()
              if (art) window.location.reload()
              else onSignOut()
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e))
            }
          }}
        >
          Endgültig löschen
        </button>
      </div>
      <p className="tiny muted center">Fuck the Pouch · {store.mode === 'demo' ? 'Demo-Modus (lokal)' : art ? 'Claude-Artefakt' : 'Cloud-Modus (Supabase EU)'}</p>
    </div>
  )
}
