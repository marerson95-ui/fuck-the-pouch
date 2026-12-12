import { useMemo, useState } from 'react'
import type { GoalPhase, Profile } from '../types'
import { dayKey } from '../lib/date'
import { money, num } from '../lib/format'
import { NumField, OTHER, ProductPicker, Req } from '../components/Fields'
import { PlanWizard } from '../components/PlanWizard'
import { DEFAULT_ONLINE, DEFAULT_RETAIL } from '../lib/price'
import { baselineFacts } from '../lib/baselineFacts'
import appIcon from '../assets/app-icon.svg?raw'
import { Icon } from '../components/Icon'

type Step = 'welcome' | 'name' | 'product' | 'habit' | 'price' | 'start' | 'plan'
const FLOW: Step[] = ['name', 'product', 'habit', 'price']

interface Draft {
  name: string
  product: string | null
  mg: number | null
  perCan: number | null
  baseline: number | null
  startMode: 'today' | 'custom' | null
  startDate: string
  currency: string
  share: number | null
  retail: number | null
  online: number | null
}

const EMPTY: Draft = { name: '', product: null, mg: null, perCan: null, baseline: null, startMode: null, startDate: '', currency: 'CHF', share: null, retail: DEFAULT_RETAIL, online: DEFAULT_ONLINE }

function stepValid(step: Step, d: Draft): boolean {
  switch (step) {
    case 'name':
      return d.name.trim().length > 0
    case 'product':
      return !!d.product && d.mg !== null && d.perCan !== null && d.perCan > 0
    case 'habit':
      return d.baseline !== null && d.baseline > 0 && (d.startMode === 'today' || (d.startMode === 'custom' && !!d.startDate))
    case 'price':
      return d.share !== null && d.retail !== null && d.retail > 0 && d.online !== null && d.online > 0
    default:
      return true
  }
}

function avgPrice(d: Draft) {
  const s = (d.share ?? 0) / 100
  return s * (d.retail ?? 0) + (1 - s) * (d.online ?? 0)
}

/** Einstieg beim ersten Öffnen: eine Frage pro Bildschirm, am Ende die eigene Ausgangslage. */
export function Onboarding({ profile, onFinish }: { profile: Profile; onFinish: (p: Profile) => Promise<void> }) {
  const [step, setStep] = useState<Step>('welcome')
  const [d, setD] = useState<Draft>({ ...EMPTY, name: profile.display_name || '' })
  const [tried, setTried] = useState(false)
  const [mode, setMode] = useState<'goal' | 'plan' | null>(null)
  const [firstGoal, setFirstGoal] = useState<number | null>(1)
  const [goalTried, setGoalTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const today = dayKey(new Date())
  const set = (patch: Partial<Draft>) => setD((o) => ({ ...o, ...patch }))

  const idx = FLOW.indexOf(step)
  const valid = stepValid(step, d)
  const next = () => {
    if (!valid) {
      setTried(true)
      return
    }
    setTried(false)
    if (step === 'welcome') setStep('name')
    else if (idx >= 0 && idx < FLOW.length - 1) setStep(FLOW[idx + 1])
    else if (step === 'price') setStep('start')
  }
  const back = () => {
    setTried(false)
    setErr(null)
    if (step === 'name') setStep('welcome')
    else if (idx > 0) setStep(FLOW[idx - 1])
    else if (step === 'start') setStep('price')
    else if (step === 'plan') setStep('start')
  }

  const built = useMemo<Profile>(() => {
    const price = Math.round(avgPrice(d) * 100) / 100
    const baseline = d.baseline ?? 0
    return {
      ...profile,
      display_name: d.name.trim(),
      product: d.product === OTHER ? '' : (d.product ?? ''),
      mg_per_pouch: d.mg ?? 0,
      pouches_per_can: d.perCan ?? 0,
      baseline_per_day: baseline,
      start_date: d.startMode === 'custom' && d.startDate ? d.startDate : today,
      currency: 'CHF',
      retail_share_pct: d.share ?? 0,
      retail_price: d.retail ?? 0,
      online_price: d.online ?? 0,
      price_per_can: price,
      goal: 'reduce',
      // Ohne Stufenplan gilt vorerst: nicht mehr als bisher
      target_per_day: Math.max(0, Math.floor(baseline)),
    }
  }, [d, profile, today])

  const finish = async (goals?: GoalPhase[]) => {
    setBusy(true)
    setErr(null)
    try {
      await onFinish({ ...built, goals: goals ?? [], target_per_day: goals?.[0]?.target ?? built.target_per_day, onboarded: true })
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  const showErr = tried && !valid

  if (step === 'welcome')
    return (
      <div className="ob ob-welcome">
        <div className="ob-hero" aria-hidden>
          <div className="ob-orb" />
          <span className="ob-icon" dangerouslySetInnerHTML={{ __html: appIcon }} />
        </div>
        <h1 className="ob-title ob-title-one">
          Fuck the <span className="grad-text">Pouch.</span>
        </h1>
        <p className="ob-lead">Dein Begleiter, um Schritt für Schritt runterzukommen. Zu zweit, mit Punkten und einer Prise Ehrgeiz.</p>
        <ul className="ob-features">
          <li>
            <span className="ob-ic">
              <Icon name="plus" size={20} />
            </span>
            <div>
              <b>Ein Tipp pro Snus</b>
              <span>Mehr musst du nie erfassen. Versprochen.</span>
            </div>
          </li>
          <li>
            <span className="ob-ic">
              <Icon name="stairs" size={20} />
            </span>
            <div>
              <b>Dein Tempo</b>
              <span>Erst ein Ziel oder gleich ein Stufenplan. Du entscheidest.</span>
            </div>
          </li>
          <li>
            <span className="ob-ic">
              <Icon name="users" size={20} />
            </span>
            <div>
              <b>Zu zweit</b>
              <span>Wochenduell mit deinem Challenge-Partner. Verlieren verboten.</span>
            </div>
          </li>
        </ul>
        <button className="btn primary big" onClick={next}>
          Einrichten · ca. 1 Minute
        </button>
      </div>
    )

  if (step === 'plan')
    return (
      <div className="ob">
        <ObHeader onBack={back} label="Dein Stufenplan" />
        <PlanWizard profile={built} avg7={null} title="Dein Stufenplan" onSave={async (goals) => finish(goals)} onCancel={back} />
        {err && <p className="note error">{err}</p>}
      </div>
    )

  if (step === 'start') {
    const perYear = built.baseline_per_day * 365
    const cans = built.pouches_per_can > 0 ? perYear / built.pouches_per_can : 0
    const cost = cans * built.price_per_can
    const mgYear = (perYear * built.mg_per_pouch) / 1000
    return (
      <div className="ob">
        <ObHeader onBack={back} label="Deine Ausgangslage" />
        <h1 className="ob-q">{d.name.trim()}, das ist dein Ausgangspunkt.</h1>
        <p className="ob-sub">So viel kostet dich dein Snus aufs Jahr gerechnet. Autsch. Ab jetzt zählt jeder Snus, den du weniger nimmst.</p>
        <div className="ob-reveal glass">
          <div className="ob-big">
            <span className="ob-big-row">
              <span className="grad-text">{money(cost, built.currency)}</span>
            </span>
            <small>pro Jahr, einfach verpufft</small>
          </div>
          <div className="ob-trio">
            <div>
              <b>{num(perYear)}</b>
              <span>Snus</span>
            </div>
            <div>
              <b>{num(cans)}</b>
              <span>Dosen</span>
            </div>
            <div>
              <b>{num(mgYear, 0)} g</b>
              <span>Nikotin</span>
            </div>
          </div>
        </div>
        <h2 className="ob-h2">Kurz ehrlich: Was dein Konsum bedeutet</h2>
        <ul className="ob-facts">
          {baselineFacts(built.baseline_per_day, built.mg_per_pouch, cost).map((f) => (
            <li key={f.title} className="glass">
              <span className="ob-fact-ic" aria-hidden>
                <Icon name={f.icon} size={17} />
              </span>
              <div>
                <b>{f.title}</b>
                <span>{f.text}</span>
              </div>
            </li>
          ))}
        </ul>
        <p className="tiny muted">Studienwerte sind Mittelwerte von Gruppen. Dein Körper kann anders reagieren. Ersetzt keine ärztliche Beratung.</p>
        <h2 className="ob-h2">Wie willst du starten?</h2>
        <div className="ob-choices" role="radiogroup">
          <div role="radio" tabIndex={0} aria-checked={mode === 'goal'} className={`ob-choice glass ${mode === 'goal' ? 'on' : ''}`} onClick={() => setMode('goal')} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setMode('goal')}>
            <span className="ob-badge">Empfohlen</span>
            <b>Erstes Ziel setzen</b>
            <span>Ein klares Tageslimit für den Anfang. Die nächste Stufe legst du fest, wenn du so weit bist, unter „Ziele“.</span>
            {mode === 'goal' && (
              <div className="ob-goal" onClick={(e) => e.stopPropagation()}>
                <span className="ob-goal-label">
                  Ab heute höchstens <Req />
                </span>
                <div className="ob-stepper">
                  <button type="button" className="btn" aria-label="Weniger" onClick={() => setFirstGoal(Math.max(0, (firstGoal ?? 1) - 1))}>
                    −
                  </button>
                  <NumField big value={firstGoal} decimals={false} onChange={setFirstGoal} placeholder="–" suffix="pro Tag" invalid={goalTried && firstGoal === null} />
                  <button type="button" className="btn" aria-label="Mehr" onClick={() => setFirstGoal((firstGoal ?? 0) + 1)}>
                    +
                  </button>
                </div>
                <p className="hint tight">
                  Bisher: {num(built.baseline_per_day, built.baseline_per_day % 1 ? 1 : 0)} pro Tag.
                  {firstGoal !== null && firstGoal >= built.baseline_per_day ? ' Das ist noch keine Reduktion. Ein Snus weniger zählt schon!' : firstGoal !== null ? ` Das sind ${num(Math.round((1 - firstGoal / built.baseline_per_day) * 100))} % weniger. Machbar? Du schaffst das.` : ''}
                </p>
              </div>
            )}
          </div>
          <div role="radio" tabIndex={0} aria-checked={mode === 'plan'} className={`ob-choice glass ${mode === 'plan' ? 'on' : ''}`} onClick={() => setMode('plan')} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setMode('plan')}>
            <b>Stufenplan</b>
            <span>Dein Tageslimit sinkt automatisch Schritt für Schritt, Woche für Woche. Dafür gibt’s Medaillen, Punkte und ewigen Ruhm.</span>
          </div>
        </div>
        {goalTried && mode === 'goal' && firstGoal === null && <p className="note error">Wie viele Snus pro Tag sollen es höchstens sein?</p>}
        {err && <p className="note error">{err}</p>}
        <div className="ob-actions">
          <button
            className="btn primary big"
            disabled={!mode || busy}
            onClick={() => {
              if (mode === 'plan') setStep('plan')
              else if (mode === 'goal') {
                if (firstGoal === null) {
                  setGoalTried(true)
                  return
                }
                void finish([{ from: today, target: firstGoal }])
              }
            }}
          >
            {busy ? 'Speichert …' : mode === 'plan' ? 'Weiter zum Stufenplan' : mode === 'goal' ? 'Los geht’s' : 'Bitte wählen'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="ob">
      <ObHeader onBack={back} label={`Schritt ${idx + 1} von ${FLOW.length}`} progress={(idx + 1) / FLOW.length} />
      <form
        key={step}
        className="ob-step"
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
      >
        {step === 'name' && (
          <>
            <h1 className="ob-q">Wie heisst du?</h1>
            <p className="ob-sub">Dein Name erscheint in der Challenge, damit klar ist, wer hier gleich abräumt.</p>
            <label>
              <span>
                Name <Req />
              </span>
              <input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Märci oder Ili" autoFocus autoComplete="given-name" maxLength={24} className={showErr ? 'invalid' : ''} />
            </label>
          </>
        )}

        {step === 'product' && (
          <>
            <h1 className="ob-q">Welche Sorte nimmst du meistens?</h1>
            <p className="ob-sub">Damit rechnet die App aus, wie viel Nikotin du dir sparst.</p>
            <ProductPicker autoFocusMg product={d.product} mg={d.mg} perCan={d.perCan} showErrors={tried} onChange={(product, mg, perCan) => set({ product, mg, perCan })} />
          </>
        )}

        {step === 'habit' && (
          <>
            <h1 className="ob-q">Wie viele Snus nimmst du bisher pro Tag?</h1>
            <p className="ob-sub">Dein Schnitt vor dem Start. Schätz ehrlich, hier schaut niemand zu. Naja, fast niemand.</p>
            <div className="ob-stepper">
              <button type="button" className="btn" aria-label="Weniger" onClick={() => set({ baseline: Math.max(1, Math.round((d.baseline ?? 1) - 1)) })}>
                −
              </button>
              <NumField big value={d.baseline} onChange={(n) => set({ baseline: n })} placeholder="–" suffix="pro Tag" invalid={tried && !(d.baseline && d.baseline > 0)} autoFocus />
              <button type="button" className="btn" aria-label="Mehr" onClick={() => set({ baseline: Math.round((d.baseline ?? 0) + 1) })}>
                +
              </button>
            </div>
            <div className="field">
              <span>
                Ab wann zählt’s? <Req />
              </span>
              <div className={`seg ${tried && !d.startMode ? 'invalid-seg' : ''}`}>
                <button type="button" className={d.startMode === 'today' ? 'on' : ''} onClick={() => set({ startMode: 'today' })}>
                  Ab heute
                </button>
                <button type="button" className={d.startMode === 'custom' ? 'on' : ''} onClick={() => set({ startMode: 'custom' })}>
                  Hab schon früher begonnen
                </button>
              </div>
            </div>
            {d.startMode === 'custom' && (
              <label>
                <span>
                  Startdatum <Req />
                </span>
                <input type="date" value={d.startDate} max={today} onChange={(e) => set({ startDate: e.target.value })} className={tried && !d.startDate ? 'invalid' : ''} />
              </label>
            )}
          </>
        )}

        {step === 'price' && (
          <>
            <h1 className="ob-q">Was kostet dich eine Dose?</h1>
            <p className="ob-sub">Online ist Snus deutlich günstiger als am Kiosk. Prüf die zwei Preise und sag uns dann, wo du in den letzten 12 Monaten gekauft hast.</p>
            <div className="price-pair">
              <label className="price-card glass">
                <span className="price-card-ic" aria-hidden>
                  <Icon name="store" size={20} />
                </span>
                <span className="price-card-t">
                  Kiosk / Detailhandel <Req />
                </span>
                <NumField money value={d.retail} onChange={(n) => set({ retail: n })} suffix="CHF" invalid={tried && !(d.retail && d.retail > 0)} />
              </label>
              <label className="price-card glass">
                <span className="price-card-ic" aria-hidden>
                  <Icon name="box" size={20} />
                </span>
                <span className="price-card-t">
                  Online <Req />
                </span>
                <NumField money value={d.online} onChange={(n) => set({ online: n })} suffix="CHF" invalid={tried && !(d.online && d.online > 0)} />
              </label>
            </div>
            <p className="hint tight">Übliche Preise pro Dose. Zahlst du anders? Einfach überschreiben.</p>
            <div className={`field share-field ${d.share === null ? 'untouched' : ''} ${tried && d.share === null ? 'invalid-field' : ''}`}>
              <span>
                Wo hast du in den letzten 12 Monaten gekauft? <Req />
              </span>
              <div className="share-val">{d.share === null ? 'Schieb den Regler auf deine Mischung' : d.share === 0 ? 'Nur online' : d.share === 100 ? 'Nur Kiosk / Detailhandel' : `${d.share} % Kiosk · ${100 - d.share} % online`}</div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={d.share ?? 50}
                aria-valuetext={d.share === null ? 'noch nicht gewählt' : `${d.share} Prozent im Detailhandel`}
                onChange={(e) => set({ share: Number(e.target.value) })}
                onPointerUp={(e) => set({ share: Number((e.target as HTMLInputElement).value) })}
                onKeyUp={(e) => set({ share: Number((e.target as HTMLInputElement).value) })}
              />
              <div className="share-ends">
                <span>nur online</span>
                <span>nur Kiosk</span>
              </div>
            </div>
            {valid && (
              <div className="price-result">
                Dein Ø Preis pro Dose <b>{money(avgPrice(d), 'CHF')}</b>
                <span>
                  = {d.share} % × {money(d.retail ?? 0, 'CHF')} + {100 - (d.share ?? 0)} % × {money(d.online ?? 0, 'CHF')}
                </span>
              </div>
            )}
          </>
        )}

        {showErr && <p className="note error">Da fehlt noch was: Füll bitte alle Felder mit * aus.</p>}
        <div className="ob-actions">
          <button className={`btn primary big ${valid ? '' : 'soft'}`} type="submit">
            Weiter
          </button>
          <p className="req-legend center">
            <span className="req">*</span> Pflichtfeld
          </p>
        </div>
      </form>
    </div>
  )
}

function ObHeader({ onBack, label, progress }: { onBack: () => void; label: string; progress?: number }) {
  return (
    <div className="ob-head">
      <button type="button" className="ob-back" onClick={onBack} aria-label="Zurück">
        <Icon name="chevronLeft" size={20} />
      </button>
      <div className="ob-head-mid">
        <span>{label}</span>
        {progress !== undefined && (
          <div className="ob-progress">
            <i style={{ width: `${progress * 100}%` }} />
          </div>
        )}
      </div>
      <span className="ob-back-spacer" />
    </div>
  )
}
