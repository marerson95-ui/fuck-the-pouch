import { MEDAL_XP } from '../lib/goals'
import { Icon } from './Icon'

/** Eine einzige Erklärung für Punkte, Medaillen und Duell, überall gleich */
export function PointsRules({ title = 'So funktionieren Punkte' }: { title?: string }) {
  return (
    <details className="card rules">
      <summary>
        {title}
        <Icon name="chevronDown" size={18} />
      </summary>
      <div>
        <ul className="rule-list">
          <li>
            Tag im Ziel (höchstens so viele Snus wie dein Limit) <b>+10</b>
          </li>
          <li>
            Je Snus unter dem Limit <b>+2, max. +10</b>
          </li>
          <li>
            Ganzer Tag ohne Snus <b>+5</b>
          </li>
          <li>
            Serie: pro Tag in Folge im Ziel <b>+1, max. +10</b>
          </li>
          <li>
            Stufe mit Gold beendet (90 % der Tage im Ziel) <b>+{MEDAL_XP.gold}</b>
          </li>
          <li>
            Stufe mit Silber beendet (75 %) <b>+{MEDAL_XP.silver}</b>
          </li>
          <li>
            Stufe mit Bronze beendet (50 %) <b>+{MEDAL_XP.bronze}</b>
          </li>
        </ul>
        <p className="hint">
          Gewertet werden abgeschlossene Tage. Im Duell zählen die Tagespunkte von Montag bis Sonntag (ohne Medaillen-Bonus), der heutige Tag läuft vorläufig mit. Weil alles am eigenen Limit gemessen wird, ist das Duell fair, egal wie viel jemand am Anfang genommen hat.
        </p>
      </div>
    </details>
  )
}
