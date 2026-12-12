import { useEffect, useState } from 'react'
import { VELO, VELO_PER_CAN } from '../lib/products'

/** Zahl aus Eingabetext (Komma oder Punkt). Leer/ungültig → null */
export function parseNum(t: string): number | null {
  const s = t.trim().replace(/\s/g, '').replace(',', '.')
  if (s === '' || s === '.' || s === '-') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

function fmt(v: number | null | undefined, money = false) {
  if (v === null || v === undefined || !Number.isFinite(v)) return ''
  return (money ? v.toFixed(2) : String(v)).replace('.', ',')
}

/**
 * Zahlenfeld, das leer bleiben darf (kein erzwungenes „0“) und Komma akzeptiert.
 * Hält den Eingabetext lokal, damit Zwischenstände wie „4,“ nicht verloren gehen.
 */
export function NumField({
  value,
  onChange,
  placeholder,
  decimals = true,
  invalid = false,
  autoFocus,
  id,
  suffix,
  big,
  money,
}: {
  value: number | null | undefined
  onChange: (n: number | null) => void
  placeholder?: string
  decimals?: boolean
  invalid?: boolean
  autoFocus?: boolean
  id?: string
  suffix?: string
  big?: boolean
  /** Betrag: mit zwei Nachkommastellen anzeigen */
  money?: boolean
}) {
  const [text, setText] = useState(fmt(value, money))
  useEffect(() => {
    // Externe Änderung übernehmen, ohne laufende Eingabe zu überschreiben
    if (parseNum(text) !== (value ?? null)) setText(fmt(value, money))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <span className={`num-field ${big ? 'big' : ''}`}>
      <input
        id={id}
        type="text"
        inputMode={decimals ? 'decimal' : 'numeric'}
        autoComplete="off"
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        className={invalid ? 'invalid' : ''}
        value={text}
        onChange={(e) => {
          const raw = decimals ? e.target.value.replace(/[^0-9.,]/g, '') : e.target.value.replace(/[^0-9]/g, '')
          setText(raw)
          const n = parseNum(raw)
          onChange(n !== null && n >= 0 ? n : null)
        }}
      />
      {suffix && <span className="num-suffix">{suffix}</span>}
    </span>
  )
}

export const OTHER = '__other__'
const MG_GROUPS = [4, 6, 8, 10.9, 14, 17, 0]

/** Sortenwahl: bei VELO-Sorte sind Nikotingehalt und Snus pro Dose fix, nur bei „Andere Sorte“ frei eingebbar */
export function ProductPicker({
  product,
  mg,
  perCan,
  onChange,
  showErrors,
  autoFocusMg,
}: {
  /** Name der VELO-Sorte, OTHER für andere Sorte, null = noch nicht gewählt */
  product: string | null
  mg: number | null
  perCan: number | null
  onChange: (product: string | null, mg: number | null, perCan: number | null) => void
  showErrors?: boolean
  autoFocusMg?: boolean
}) {
  const velo = VELO.find((v) => v.name === product)
  return (
    <>
      <label>
        <span>
          Sorte <Req />
        </span>
        <select
          value={product ?? ''}
          className={showErrors && !product ? 'invalid' : ''}
          onChange={(e) => {
            const val = e.target.value
            if (val === OTHER) onChange(OTHER, null, null)
            else {
              const v = VELO.find((x) => x.name === val)
              onChange(v ? v.name : null, v ? v.mg : null, v ? VELO_PER_CAN : null)
            }
          }}
        >
          <option value="" disabled>
            Bitte wählen …
          </option>
          {MG_GROUPS.map((g) => (
            <optgroup key={g} label={g === 0 ? 'Nikotinfrei' : `${String(g).replace('.', ',')} mg pro Snus`}>
              {VELO.filter((v) => v.mg === g).map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label="Sonstiges">
            <option value={OTHER}>Andere Sorte – Nikotingehalt selbst eingeben</option>
          </optgroup>
        </select>
      </label>
      {velo && (
        <div className="mg-fixed" aria-live="polite">
          <b>{String(velo.mg).replace('.', ',')} mg</b> Nikotin pro Snus · <b>{VELO_PER_CAN}</b> Snus pro Dose <span className="muted">· laut Händlerangabe</span>
        </div>
      )}
      {product === OTHER && (
        <div className="grid2">
          <label>
            <span>
              Nikotin pro Snus <Req />
            </span>
            <NumField value={mg} onChange={(n) => onChange(OTHER, n, perCan)} placeholder="laut Dose" suffix="mg" invalid={!!showErrors && mg === null} autoFocus={autoFocusMg} />
          </label>
          <label>
            <span>
              Snus pro Dose <Req />
            </span>
            <NumField value={perCan} decimals={false} onChange={(n) => onChange(OTHER, mg, n)} placeholder="Anzahl" invalid={!!showErrors && !(perCan && perCan > 0)} />
          </label>
        </div>
      )}
    </>
  )
}

export function Req() {
  return (
    <span className="req" aria-label="Pflichtfeld" title="Pflichtfeld">
      *
    </span>
  )
}
