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
            <span>
              Medaille am Ende jeder Stufe: Gold ab 90 %, Silber ab 75 %, Bronze ab 50 % der Tage im Ziel
            </span>
          </li>
        </ul>
        <p className="hint">
          Punkte zählen fürs Wochenduell, von Montag bis Sonntag; der heutige Tag läuft vorläufig mit. Medaillen bewerten, wie viele Tage einer Stufe im Ziel waren. Gewertet werden abgeschlossene Tage. Weil alles am eigenen Limit gemessen wird, ist das Duell fair, egal wie viel jemand am Anfang genommen hat.
        </p>
      </div>
    </details>
  )
}
