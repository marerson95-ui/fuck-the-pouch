import { useEffect, useState } from 'react'
import type { GameState } from '../lib/goals'
import { safeStorage } from '../lib/safeStorage'
import { Icon, type IconName } from './Icon'

interface Item {
  icon: IconName
  kind: 'level' | 'badge'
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
    if (game.level > (seen.level ?? 1)) fresh.push({ icon: 'sparkle', kind: 'level', title: `Level ${game.level}: ${game.levelName}`, text: 'Level up! Du wirst langsam unheimlich gut.' })
    for (const b of game.badges) if (b.done && !seen.badges?.includes(b.id)) fresh.push({ icon: b.icon, kind: 'badge', title: b.title, text: b.desc })
    if (fresh.length) setItems(fresh)
    save()
  }, [userId, game])

  if (!items.length) return null
  const it = items[0]
  return (
    <div className="celebrate" role="dialog" aria-modal="true" onClick={() => setItems((x) => x.slice(1))}>
      <div className="confetti" aria-hidden>
        {Array.from({ length: 28 }).map((_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.12}s`, background: ['#3fe0f2', '#8c6dff', '#34d399', '#f5b94a', '#f2f4f8'][i % 5] }} />
        ))}
      </div>
      <div className="celebrate-card" onClick={(e) => e.stopPropagation()}>
        <div className="badge done" style={{ cursor: 'default' }}>
          <span className="badge-disc">
            <Icon name={it.icon} size={38} stroke={1.6} />
          </span>
        </div>
        <span className="celebrate-kicker">{it.kind === 'level' ? 'Level-Aufstieg' : 'Abzeichen freigeschaltet'}</span>
        <h2>{it.title}</h2>
        <p className="muted">{it.text}</p>
        <button className="btn primary" onClick={() => setItems((x) => x.slice(1))}>
          {items.length > 1 ? `Weiter (${items.length - 1})` : 'Weiter'}
        </button>
      </div>
    </div>
  )
}
