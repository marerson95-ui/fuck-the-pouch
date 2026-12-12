import { useEffect, useState } from 'react'
import type { GameState } from '../lib/goals'
import { safeStorage } from '../lib/safeStorage'

interface Item {
  icon: string
  title: string
  text: string
}

/** Zeigt neu erreichte Abzeichen und Level-Aufstiege einmalig als Feier-Overlay */
export function Celebrate({ userId, game }: { userId: string; game: GameState }) {
  const [items, setItems] = useState<Item[]>([])
  useEffect(() => {
    const key = `stopsnus.seen.${userId}`
    const raw = safeStorage.get(key)
    const done = game.badges.filter((b) => b.done).map((b) => b.id)
    const save = () => safeStorage.set(key, JSON.stringify({ badges: done, level: game.level }))
    if (!raw) {
      save() // erster Start: nichts nachfeiern
      return
    }
    let seen: { badges: string[]; level: number }
    try {
      seen = JSON.parse(raw)
    } catch {
      save()
      return
    }
    const fresh: Item[] = []
    if (game.level > (seen.level ?? 1)) fresh.push({ icon: '⬆️', title: `Level ${game.level}: ${game.levelName}`, text: 'Level up! Du wirst langsam unheimlich gut.' })
    for (const b of game.badges) if (b.done && !seen.badges?.includes(b.id)) fresh.push({ icon: b.icon, title: b.title, text: b.desc })
    if (fresh.length) setItems(fresh)
    save()
  }, [userId, game])

  if (!items.length) return null
  const it = items[0]
  return (
    <div className="celebrate" role="dialog" aria-modal="true" onClick={() => setItems((x) => x.slice(1))}>
      <div className="confetti" aria-hidden>
        {Array.from({ length: 28 }).map((_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.12}s`, background: ['#22e4ff', '#8a5cff', '#5df2c6', '#ffc46b', '#ff6b9a'][i % 5] }} />
        ))}
      </div>
      <div className="celebrate-card glass" onClick={(e) => e.stopPropagation()}>
        <span className="celebrate-icon">{it.icon}</span>
        <span className="tiny muted">{it.icon === '⬆️' ? 'Level-Aufstieg' : 'Abzeichen freigeschaltet'}</span>
        <h2>{it.title}</h2>
        <p className="muted">{it.text}</p>
        <button className="btn primary" onClick={() => setItems((x) => x.slice(1))}>
          {items.length > 1 ? `Weiter (${items.length - 1})` : 'Super!'}
        </button>
      </div>
    </div>
  )
}
