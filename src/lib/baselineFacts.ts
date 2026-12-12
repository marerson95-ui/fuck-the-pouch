import type { IconName } from '../components/Icon'
// Einordnung des bisherigen Konsums für den Einstieg („Ausgangspunkt“).
// Quellen-IDs verweisen auf SOURCES in src/health.ts (werden in der App bewusst nicht angezeigt).

export interface BaselineFact {
  icon: IconName
  title: string
  text: string
  sources: string[]
}

/** Nikotin-Spitzenwert im Blut: ZYN 8 mg (60 Min.) Cmax 18,5 ng/ml (Lunell 2020) vs. Zigarette 15,2 ng/ml
 *  (Mallock-Ohnesorg 2024). Konservativ gerundet: 1 Snus à 8 mg ≈ 1 Zigarette.
 *  „Leichte“ Zigaretten wie Marlboro Gold liefern durch kompensatorisches Rauchen ähnlich viel
 *  Nikotin wie normale (NCI Monograph 13), daher gilt der Vergleich auch für diese Referenz. */
export const MG_PER_CIGARETTE_EQUIV = 8

/** Puls/Blutdruck: Anstieg innert 5 Min., erhöht über 45 Min. Gebrauch + 30 Min. danach (Antoniewicz 2018) */
const ELEVATED_MIN_PER_SNUS = 75
const WAKING_HOURS = 16

function de(n: number, digits = 0) {
  return n.toLocaleString('de-CH', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function baselineFacts(perDay: number, mgPerSnus: number, yearlyCost: number): BaselineFact[] {
  const out: BaselineFact[] = []
  if (mgPerSnus > 0) {
    const cig = (perDay * mgPerSnus) / MG_PER_CIGARETTE_EQUIV
    out.push({
      icon: 'bolt',
      title: `Nikotin wie ≈ ${de(Math.max(1, Math.round(cig)))} Marlboro Gold pro Tag`,
      text: 'Gemessen am Nikotin-Spitzenwert im Blut bringt ein Snus mit 8 mg etwa so viel wie eine Zigarette. Grobe Schätzung. Und klar: Ohne Rauch ist Snus insgesamt weniger schädlich als Rauchen.',
      sources: ['lunell', 'mallock', 'nci13'],
    })
    const hours = (perDay * ELEVATED_MIN_PER_SNUS) / 60
    out.push({
      icon: 'heart',
      title: hours >= WAKING_HOURS ? 'Puls und Blutdruck: praktisch den ganzen Tag erhöht' : `Puls und Blutdruck: bis zu ${de(hours, hours < 10 ? 1 : 0)} Std. pro Tag erhöht`,
      text: 'Nach jedem Snus steigen beide innert 5 Minuten an und bleiben in Studien rund 75 Minuten erhöht. Dein Herz hat also ziemlich oft Überstunden.',
      sources: ['antoniewicz', 'mallock'],
    })
  }
  out.push({
    icon: 'moon',
    title: 'Häufiger Mühe beim Einschlafen',
    text: 'In einer Studie mit über 26 000 Personen hatten Snus-Nutzer deutlich häufiger Einschlafprobleme und schnarchten öfter. Ursache und Wirkung sind dabei nicht bewiesen.',
    sources: ['gudnadottir'],
  })
  out.push({
    icon: 'wallet',
    title: `In 10 Jahren: CHF ${de(Math.round(yearlyCost * 10 / 100) * 100)}`,
    text: 'So viel kostet dich dein Snus bei gleichem Konsum, ohne Preiserhöhungen. Überleg mal, was du damit sonst anstellen könntest.',
    sources: [],
  })
  return out
}
