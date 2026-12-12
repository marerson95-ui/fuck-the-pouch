// Einheitlicher Icon-Satz (24er Raster, Linienstärke 1.75). Ersetzt Emojis in der Oberfläche.
const P = {
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2',
  flame: 'M12 21.5c3.9 0 7-2.8 7-6.8 0-2.9-1.5-5.2-3.4-7-.4 1.7-1.3 3-2.4 3.5.2-3.4-1.2-6.4-3.7-9.2.1 3.9-4.5 6.4-4.5 11.7 0 4.5 3.1 7.8 7 7.8z',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v1a3 3 0 0 1-3 3M7 5H4v1a3 3 0 0 0 3 3',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z',
  chart: 'M4 20V11M10 20V5M16 20v-6M21 20H3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  today: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2',
  chevronRight: 'm9.5 6 6 6-6 6',
  chevronLeft: 'm14.5 6-6 6 6 6',
  chevronDown: 'm6 9.5 6 6 6-6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  wallet: 'M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3.5M4 7.5V17a2 2 0 0 0 2 2h14v-10.5H6.5A2.5 2.5 0 0 1 4 7.5zM16.5 14h.01',
  banknote: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 10v4M17.5 10v4',
  bank: 'M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  leaf: 'M5 20c0-8.5 5-14.5 15-15.5C19 14.5 14 19.5 5 20zM5 20l7.5-7.5',
  heart: 'M12 20s-7.5-4.6-7.5-10.4A4.1 4.1 0 0 1 12 7.2a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z',
  activity: 'M3 12h4l2.5-6.5 5 13L17 12h4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  shield: 'M12 3 5 6v5.2c0 4.3 3 8.1 7 9.8 4-1.7 7-5.5 7-9.8V6z',
  lock: 'M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  pin: 'M12 21s-6.5-5.6-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21zM12 12.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z',
  eyeOff: 'M3.5 3.5l17 17M10.6 6.1c.5-.1.9-.1 1.4-.1 5 0 9 6 9 6a15.6 15.6 0 0 1-2.7 3.2M6.6 7.6C4.4 9.1 3 12 3 12s4 6 9 6c1.3 0 2.5-.3 3.6-.8M9.9 9.9a3 3 0 0 0 4.2 4.2',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10',
  bolt: 'M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3.5V7M16 3.5V7',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  trendDown: 'M3 7l6 6 4-4 8 8M21 11.5V17h-5.5',
  hourglass: 'M7 3h10M7 21h10M8 3c0 4.5 8 5 8 9s-8 4.5-8 9M16 3c0 4.5-8 5-8 9s8 4.5 8 9',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  stairs: 'M4 20h4.5v-4.5H13V11h4.5V6.5H21',
  mountain: 'M3 20 9.5 9l4 6.5 2.5-3.5L21 20z',
  crown: 'M4 18.5h16M5 15.5 3.5 7l5 3.5L12 4.5l3.5 6 5-3.5-1.5 8.5z',
  gem: 'M6.5 4h11L21 9l-9 11L3 9zM3 9h18M10 4l-1.5 5L12 20M14 4l1.5 5L12 20',
  flag: 'M5 21V4M5 4h11.5l-2 4 2 4H5',
  seedling: 'M12 21v-8M12 13c0-4-3-6.5-7.5-6.5 0 4 3 6.5 7.5 6.5zM12 11c0-3.5 2.5-6.5 7.5-6.5 0 4-3 6.5-7.5 6.5z',
  tree: 'M12 21v-4.5M12 3l5.5 7.5h-2.5l4 5.5H5l4-5.5H6.5z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  pouch: 'M6 8.5A3.5 3.5 0 0 1 9.5 5h5A3.5 3.5 0 0 1 18 8.5v7a3.5 3.5 0 0 1-3.5 3.5h-5A3.5 3.5 0 0 1 6 15.5z',
  medal: 'M12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM8.5 10.8 6 3h4l2 5 2-5h4l-2.5 7.8',
  sparkle: 'M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9-1.9 5.1-1.9-5.1L5 10.5l5.1-1.9z',
  ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8',
  store: 'M4 9.5 5.5 4h13L20 9.5M4 9.5V20h16V9.5M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M10 20v-5h4v5',
  box: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9',
  swords: 'M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 14.5 3 21M3 18l3 3M14.5 9.5 21 3V6l-5 5',
} as const

export type IconName = keyof typeof P

export function Icon({ name, size = 20, stroke = 1.75, className }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  return (
    <svg className={`icon ${className ?? ''}`} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={P[name]} />
    </svg>
  )
}
