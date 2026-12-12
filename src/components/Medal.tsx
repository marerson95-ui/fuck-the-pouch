import type { Medal as M } from '../lib/goals'

const C = {
  gold: ['#ffe08a', '#e0a526'],
  silver: ['#f1f4f8', '#9aa3b2'],
  bronze: ['#f2b98a', '#b06a3b'],
} as const

/** Medaille als gezeichnete Plakette (statt Emoji) */
export function Medal({ kind, size = 28, label }: { kind: M; size?: number; label?: string | number }) {
  if (!kind)
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="medal none">
        <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
        {label !== undefined && (
          <text x="16" y="20.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">
            {label}
          </text>
        )}
      </svg>
    )
  const [a, b] = C[kind]
  const id = `m-${kind}`
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-label={kind} className="medal">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill={`url(#${id})`} />
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="1.2" />
      <path d="M16 10.2l1.7 3.5 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5z" fill="rgba(0,0,0,.28)" />
    </svg>
  )
}
