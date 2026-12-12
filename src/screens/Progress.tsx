import { useState } from 'react'
import type { UserData } from '../lib/useUserData'
import { Analytics } from './Analytics'
import { Health } from './Health'

/** Persönlicher Fortschritt: Statistik und Gesundheit unter einem Reiter */
export function Progress({ data }: { data: UserData }) {
  const [view, setView] = useState<'stats' | 'health'>('stats')
  return (
    <>
      <div className="page page-head">
        <h1>Fortschritt</h1>
        <div className="seg">
          <button className={view === 'stats' ? 'on' : ''} onClick={() => setView('stats')}>
            Statistik
          </button>
          <button className={view === 'health' ? 'on' : ''} onClick={() => setView('health')}>
            Gesundheit
          </button>
        </div>
      </div>
      <div key={view} className="fade-in embedded">
        {view === 'stats' ? <Analytics data={data} /> : <Health data={data} />}
      </div>
    </>
  )
}
